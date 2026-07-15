import "server-only";

import type { AssetType, TransactionType } from "@prisma/client";
import { getDb } from "@/lib/db";
import {
  firstradeAccountReference,
  inferFirstradeAssetType,
  maskFirstradeFileName,
  parseFirstradeCsv,
} from "@/modules/imports/services/firstrade-csv";

export interface FirstradeImportResult {
  duplicate: boolean;
  transactions: number;
  holdings: number;
  invalidRows: number;
  accountName: string;
}

interface Position {
  assetId: string;
  quantity: number;
  costBasis: number;
}

const EPSILON = 1e-8;

function cashEffect(transaction: {
  type: TransactionType;
  grossAmount: unknown;
}): number {
  const amount = Number(transaction.grossAmount);
  switch (transaction.type) {
    case "BUY":
      return -Math.abs(amount);
    case "SELL":
    case "DEPOSIT":
    case "DIVIDEND":
    case "INTEREST":
    case "STAKING_REWARD":
      return Math.abs(amount);
    case "WITHDRAWAL":
    case "FEE":
      return -Math.abs(amount);
    case "TRANSFER":
      return amount;
  }
}

export async function importFirstradeCsvFile(
  userId: string,
  fileName: string,
  csv: string,
): Promise<FirstradeImportResult> {
  const parsed = parseFirstradeCsv(csv);
  if (parsed.transactions.length === 0) {
    throw new Error("No importable Firstrade transactions were found.");
  }

  const db = getDb();
  const existingImport = await db.importedFile.findUnique({
    where: {
      userId_contentHash_importType: {
        userId,
        contentHash: parsed.contentHash,
        importType: "FIRSTRADE_ACCOUNT_HISTORY",
      },
    },
  });
  if (existingImport?.status === "IMPORTED") {
    const accountReference = firstradeAccountReference(fileName);
    const connection = await db.brokerConnection.findFirst({
      where: {
        userId,
        broker: "FIRSTRADE",
        displayName: accountReference.displayName,
      },
      include: { accounts: { include: { holdings: true } } },
    });
    return {
      duplicate: true,
      transactions: existingImport.validRows,
      holdings: connection?.accounts[0]?.holdings.length ?? 0,
      invalidRows: existingImport.invalidRows,
      accountName: accountReference.displayName,
    };
  }

  const reference = firstradeAccountReference(fileName);
  const safeFileName = maskFirstradeFileName(fileName);
  const capturedAt = new Date();

  return db.$transaction(async (tx) => {
    const importedFile = await tx.importedFile.upsert({
      where: {
        userId_contentHash_importType: {
          userId,
          contentHash: parsed.contentHash,
          importType: "FIRSTRADE_ACCOUNT_HISTORY",
        },
      },
      create: {
        userId,
        broker: "FIRSTRADE",
        fileName: safeFileName,
        contentHash: parsed.contentHash,
        importType: "FIRSTRADE_ACCOUNT_HISTORY",
        status: "VALIDATING",
        rowCount: parsed.rowCount,
        validRows: parsed.transactions.length,
        invalidRows: parsed.invalidRows.length,
        mapping: {
          headers: parsed.headers,
          format: "Firstrade account history",
        },
        errorSummary:
          parsed.invalidRows.length > 0
            ? { rows: parsed.invalidRows }
            : undefined,
      },
      update: {
        fileName: safeFileName,
        status: "VALIDATING",
        rowCount: parsed.rowCount,
        validRows: parsed.transactions.length,
        invalidRows: parsed.invalidRows.length,
        mapping: {
          headers: parsed.headers,
          format: "Firstrade account history",
        },
        errorSummary:
          parsed.invalidRows.length > 0
            ? { rows: parsed.invalidRows }
            : undefined,
      },
    });

    const connection = await tx.brokerConnection.upsert({
      where: {
        userId_broker_displayName: {
          userId,
          broker: "FIRSTRADE",
          displayName: reference.displayName,
        },
      },
      create: {
        userId,
        broker: "FIRSTRADE",
        displayName: reference.displayName,
        status: "PENDING",
        permissions: { readOnly: true, method: "CSV" },
      },
      update: {
        status: "PENDING",
        permissions: { readOnly: true, method: "CSV" },
        lastError: null,
      },
    });

    const account = await tx.investmentAccount.upsert({
      where: {
        brokerConnectionId_externalId: {
          brokerConnectionId: connection.id,
          externalId: reference.externalId,
        },
      },
      create: {
        userId,
        brokerConnectionId: connection.id,
        externalId: reference.externalId,
        name: reference.displayName,
        accountType: "Brokerage",
        currency: "USD",
      },
      update: { name: reference.displayName, isActive: true },
    });

    const assetIds = new Map<string, string>();
    const ensureAsset = async (
      symbol: string,
      name: string,
      type?: AssetType,
    ): Promise<string> => {
      const cached = assetIds.get(symbol);
      if (cached) return cached;
      const assetType = type ?? inferFirstradeAssetType(name);
      const asset = await tx.asset.upsert({
        where: {
          symbol_type_currency_exchange: {
            symbol,
            type: assetType,
            currency: "USD",
            exchange: "FIRSTRADE",
          },
        },
        create: {
          symbol,
          name,
          type: assetType,
          currency: "USD",
          exchange: "FIRSTRADE",
        },
        update: { name },
      });
      assetIds.set(symbol, asset.id);
      return asset.id;
    };

    for (const transaction of parsed.transactions) {
      const assetId = transaction.symbol
        ? await ensureAsset(
            transaction.symbol,
            transaction.assetName ?? transaction.symbol,
          )
        : null;
      await tx.transaction.upsert({
        where: {
          accountId_externalId: {
            accountId: account.id,
            externalId: transaction.externalId,
          },
        },
        create: {
          accountId: account.id,
          assetId,
          externalId: transaction.externalId,
          sourceHash: transaction.externalId,
          type: transaction.type,
          quantity: transaction.quantity,
          unitPrice: transaction.unitPrice,
          grossAmount: transaction.amount,
          fee: transaction.fee,
          currency: "USD",
          occurredAt: transaction.occurredAt,
          description: transaction.description,
        },
        update: {
          assetId,
          type: transaction.type,
          quantity: transaction.quantity,
          unitPrice: transaction.unitPrice,
          grossAmount: transaction.amount,
          fee: transaction.fee,
          occurredAt: transaction.occurredAt,
          description: transaction.description,
        },
      });
    }

    const storedTransactions = await tx.transaction.findMany({
      where: { accountId: account.id },
      orderBy: [{ occurredAt: "asc" }, { externalId: "asc" }],
    });
    const positions = new Map<string, Position>();
    for (const transaction of storedTransactions) {
      if (
        !transaction.assetId ||
        (transaction.type !== "BUY" && transaction.type !== "SELL") ||
        transaction.quantity === null ||
        transaction.unitPrice === null
      ) {
        continue;
      }
      const quantity = Number(transaction.quantity);
      const price = Number(transaction.unitPrice);
      const position = positions.get(transaction.assetId) ?? {
        assetId: transaction.assetId,
        quantity: 0,
        costBasis: 0,
      };
      if (transaction.type === "BUY") {
        position.quantity += quantity;
        position.costBasis += quantity * price + Number(transaction.fee);
      } else if (position.quantity > EPSILON) {
        const sold = Math.min(quantity, position.quantity);
        position.costBasis -= sold * (position.costBasis / position.quantity);
        position.quantity -= quantity;
        if (position.quantity <= EPSILON) {
          position.quantity = 0;
          position.costBasis = 0;
        }
      }
      positions.set(transaction.assetId, position);
    }

    const cashBalance = storedTransactions.reduce(
      (sum, transaction) => sum + cashEffect(transaction),
      0,
    );
    await tx.investmentAccount.update({
      where: { id: account.id },
      data: { cashBalance },
    });
    await tx.holding.deleteMany({ where: { accountId: account.id } });

    let holdings = 0;
    for (const position of positions.values()) {
      if (position.quantity <= EPSILON) continue;
      const averageCost = position.costBasis / position.quantity;
      await tx.holding.create({
        data: {
          accountId: account.id,
          assetId: position.assetId,
          quantity: position.quantity,
          averageCost,
          // The account-history export has trades, not live quotes. Keep the
          // price unavailable instead of presenting the last trade as current.
          marketPrice: 0,
          marketValue: 0,
          unrealizedGain: null,
          dailyChange: 0,
          currency: "USD",
          sourceUpdatedAt: capturedAt,
        },
      });
      holdings += 1;
    }
    await tx.importedFile.update({
      where: { id: importedFile.id },
      data: { status: "IMPORTED" },
    });
    await tx.brokerConnection.update({
      where: { id: connection.id },
      data: {
        status: "CONNECTED",
        lastSyncAt: capturedAt,
        lastSuccessfulSyncAt: capturedAt,
        lastError: null,
        syncCursor: {
          method: "CSV",
          lastContentHash: parsed.contentHash,
          lastFileName: safeFileName,
        },
      },
    });
    await tx.auditLog.create({
      data: {
        userId,
        action: "FIRSTRADE_CSV_IMPORTED",
        entityType: "ImportedFile",
        entityId: importedFile.id,
        metadata: {
          accountId: account.id,
          rows: parsed.rowCount,
          transactions: parsed.transactions.length,
          invalidRows: parsed.invalidRows.length,
          holdings,
        },
      },
    });

    return {
      duplicate: false,
      transactions: parsed.transactions.length,
      holdings,
      invalidRows: parsed.invalidRows.length,
      accountName: reference.displayName,
    };
  });
}
