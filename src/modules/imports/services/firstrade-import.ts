import "server-only";

import type { AssetType, TransactionType } from "@prisma/client";
import { getDb } from "@/lib/db";
import {
  diffPositions,
  summarizePositionDiff,
  type PositionDiff,
} from "@/modules/imports/services/import-position-diff";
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

export interface FirstradeImportPreview {
  accountName: string;
  contentHash: string;
  transactionsInFile: number;
  newTransactions: number;
  diff: PositionDiff;
  summary: string[];
}

interface Position {
  assetId: string;
  quantity: number;
  costBasis: number;
}

const EPSILON = 1e-8;

interface PreviewTransaction {
  externalId: string;
  symbol: string | null;
  assetType: AssetType | null;
  type: TransactionType;
  quantity: number | null;
  unitPrice: number | null;
  fee: number;
  occurredAt: Date;
}

function assertOriginalFirstradeFileName(fileName: string): void {
  if (!/FT_CSV_\d+\.csv$/i.test(fileName)) {
    throw new Error(
      "Import blocked: keep the original Firstrade FT_CSV_account.csv filename so holdings cannot be merged into the wrong account.",
    );
  }
}

function assertNoInvalidRows(parsed: ReturnType<typeof parseFirstradeCsv>) {
  if (parsed.invalidRows.length > 0) {
    throw new Error(
      `Import blocked: ${parsed.invalidRows.length} invalid Firstrade row${parsed.invalidRows.length === 1 ? "" : "s"}. Fix or re-export the file before rebuilding holdings.`,
    );
  }
}

function reconstructPreviewPositions(transactions: PreviewTransaction[]) {
  const positions = new Map<
    string,
    {
      symbol: string;
      assetType: AssetType;
      quantity: number;
      costBasis: number;
    }
  >();
  for (const transaction of transactions.toSorted(
    (a, b) =>
      a.occurredAt.getTime() - b.occurredAt.getTime() ||
      a.externalId.localeCompare(b.externalId),
  )) {
    if (
      !transaction.symbol ||
      !transaction.assetType ||
      (transaction.type !== "BUY" && transaction.type !== "SELL") ||
      transaction.quantity === null ||
      transaction.unitPrice === null
    ) {
      continue;
    }
    const key = `${transaction.symbol}:${transaction.assetType}`;
    const position = positions.get(key) ?? {
      symbol: transaction.symbol,
      assetType: transaction.assetType,
      quantity: 0,
      costBasis: 0,
    };
    if (transaction.type === "BUY") {
      position.quantity += transaction.quantity;
      position.costBasis +=
        transaction.quantity * transaction.unitPrice + transaction.fee;
    } else if (position.quantity > EPSILON) {
      const sold = Math.min(transaction.quantity, position.quantity);
      position.costBasis -= sold * (position.costBasis / position.quantity);
      position.quantity -= transaction.quantity;
      if (position.quantity <= EPSILON) {
        position.quantity = 0;
        position.costBasis = 0;
      }
    }
    positions.set(key, position);
  }
  return [...positions.values()]
    .filter((position) => position.quantity > EPSILON)
    .map((position) => ({
      symbol: position.symbol,
      assetType: position.assetType,
      quantity: position.quantity,
      averageCost: position.costBasis / position.quantity,
    }));
}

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

export async function previewFirstradeCsvFile(
  userId: string,
  fileName: string,
  csv: string,
): Promise<FirstradeImportPreview> {
  assertOriginalFirstradeFileName(fileName);
  const parsed = parseFirstradeCsv(csv);
  assertNoInvalidRows(parsed);
  const reference = firstradeAccountReference(fileName);
  const account = await getDb().investmentAccount.findFirst({
    where: {
      userId,
      externalId: reference.externalId,
      brokerConnection: { broker: "FIRSTRADE" },
    },
    include: {
      holdings: { include: { asset: true } },
      transactions: { include: { asset: true } },
    },
  });
  const existingTransactions: PreviewTransaction[] =
    account?.transactions.flatMap((transaction) =>
      transaction.externalId
        ? [
            {
              externalId: transaction.externalId,
              symbol: transaction.asset?.symbol ?? null,
              assetType: transaction.asset?.type ?? null,
              type: transaction.type,
              quantity:
                transaction.quantity === null
                  ? null
                  : Number(transaction.quantity),
              unitPrice:
                transaction.unitPrice === null
                  ? null
                  : Number(transaction.unitPrice),
              fee: Number(transaction.fee),
              occurredAt: transaction.occurredAt,
            },
          ]
        : [],
    ) ?? [];
  const merged = new Map(
    existingTransactions.map((transaction) => [
      transaction.externalId,
      transaction,
    ]),
  );
  let newTransactions = 0;
  for (const transaction of parsed.transactions) {
    if (!merged.has(transaction.externalId)) newTransactions += 1;
    merged.set(transaction.externalId, {
      externalId: transaction.externalId,
      symbol: transaction.symbol ?? null,
      assetType: transaction.symbol
        ? inferFirstradeAssetType(transaction.assetName ?? transaction.symbol)
        : null,
      type: transaction.type,
      quantity: transaction.quantity ?? null,
      unitPrice: transaction.unitPrice ?? null,
      fee: transaction.fee,
      occurredAt: transaction.occurredAt,
    });
  }
  const diff = diffPositions(
    account?.holdings.map((holding) => ({
      symbol: holding.asset.symbol,
      assetType: holding.asset.type,
      quantity: Number(holding.quantity),
      averageCost:
        holding.averageCost === null ? null : Number(holding.averageCost),
    })) ?? [],
    reconstructPreviewPositions([...merged.values()]),
  );
  return {
    accountName: reference.displayName,
    contentHash: parsed.contentHash,
    transactionsInFile: parsed.transactions.length,
    newTransactions,
    diff,
    summary: [
      `${newTransactions} new transaction${newTransactions === 1 ? "" : "s"} · ${parsed.transactions.length - newTransactions} already known`,
      ...summarizePositionDiff(diff),
    ],
  };
}

export async function importFirstradeCsvFile(
  userId: string,
  fileName: string,
  csv: string,
): Promise<FirstradeImportResult> {
  assertOriginalFirstradeFileName(fileName);
  const parsed = parseFirstradeCsv(csv);
  assertNoInvalidRows(parsed);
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
