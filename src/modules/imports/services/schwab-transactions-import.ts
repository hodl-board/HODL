import "server-only";

import type { AssetType, Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { parseSchwabTransactionsCsv } from "@/modules/imports/services/schwab-transactions-csv";

export interface SchwabTransactionsImportResult {
  duplicate: boolean;
  transactions: number;
  invalidRows: number;
  accountName: string;
}

function jsonObject(
  value: Prisma.JsonValue | null,
): Record<string, Prisma.JsonValue> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, Prisma.JsonValue>)
    : {};
}

function inferAssetType(name: string): AssetType {
  return /\bETF\b|EXCHANGE TRADED|\bISHARES\b|\bSPDR\b|\bVANGUARD\b.*\bINDEX\b/i.test(
    name,
  )
    ? "ETF"
    : "STOCK";
}

export async function importSchwabTransactionsCsvFile(
  userId: string,
  fileName: string,
  csv: string,
): Promise<SchwabTransactionsImportResult> {
  const parsed = parseSchwabTransactionsCsv(fileName, csv);
  if (parsed.invalidRows.length > 0) {
    throw new Error(
      `Import blocked: ${parsed.invalidRows.length} invalid Schwab transaction row${parsed.invalidRows.length === 1 ? "" : "s"}. Fix or re-export the file before importing it.`,
    );
  }
  if (parsed.transactions.length === 0) {
    throw new Error("No importable Schwab transactions were found.");
  }

  const db = getDb();
  const importType = "SCHWAB_ACCOUNT_HISTORY";
  const existingImport = await db.importedFile.findUnique({
    where: {
      userId_contentHash_importType: {
        userId,
        contentHash: parsed.contentHash,
        importType,
      },
    },
  });
  if (existingImport?.status === "IMPORTED") {
    return {
      duplicate: true,
      transactions: existingImport.validRows,
      invalidRows: existingImport.invalidRows,
      accountName: parsed.account.displayName,
    };
  }

  const safeFileName = fileName.slice(0, 255);
  const capturedAt = new Date();
  return db.$transaction(async (tx) => {
    const importedFile = await tx.importedFile.upsert({
      where: {
        userId_contentHash_importType: {
          userId,
          contentHash: parsed.contentHash,
          importType,
        },
      },
      create: {
        userId,
        broker: "SCHWAB",
        fileName: safeFileName,
        contentHash: parsed.contentHash,
        importType,
        status: "VALIDATING",
        rowCount: parsed.rowCount,
        validRows: parsed.transactions.length,
        invalidRows: parsed.invalidRows.length,
        mapping: {
          headers: parsed.headers,
          format: "Schwab account history",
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
          format: "Schwab account history",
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
          broker: "SCHWAB",
          displayName: "Charles Schwab",
        },
      },
      create: {
        userId,
        broker: "SCHWAB",
        displayName: "Charles Schwab",
        status: "PENDING",
        permissions: { readOnly: true, method: "CSV" },
      },
      update: {
        status: "PENDING",
        lastError: null,
      },
    });
    const account = await tx.investmentAccount.upsert({
      where: {
        brokerConnectionId_externalId: {
          brokerConnectionId: connection.id,
          externalId: parsed.account.externalId,
        },
      },
      create: {
        userId,
        brokerConnectionId: connection.id,
        externalId: parsed.account.externalId,
        name: parsed.account.displayName,
        accountType: parsed.account.accountType,
        currency: "USD",
      },
      update: {
        name: parsed.account.displayName,
        accountType: parsed.account.accountType,
        isActive: true,
      },
    });

    const assetIds = new Map<string, string>();
    const ensureAsset = async (symbol: string, name: string) => {
      const cached = assetIds.get(symbol);
      if (cached) return cached;
      const existing = await tx.asset.findFirst({
        where: { symbol, currency: "USD", exchange: "SCHWAB" },
        orderBy: { createdAt: "asc" },
      });
      if (existing) {
        assetIds.set(symbol, existing.id);
        return existing.id;
      }
      const type = inferAssetType(name);
      const asset = await tx.asset.upsert({
        where: {
          symbol_type_currency_exchange: {
            symbol,
            type,
            currency: "USD",
            exchange: "SCHWAB",
          },
        },
        create: {
          symbol,
          name,
          type,
          currency: "USD",
          exchange: "SCHWAB",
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
          sourceHash: transaction.sourceHash,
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
          sourceHash: transaction.sourceHash,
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

    await tx.importedFile.update({
      where: { id: importedFile.id },
      data: { status: "IMPORTED" },
    });
    const syncCursor = jsonObject(connection.syncCursor);
    await tx.brokerConnection.update({
      where: { id: connection.id },
      data: {
        status: "CONNECTED",
        lastSyncAt: capturedAt,
        lastSuccessfulSyncAt: capturedAt,
        lastError: null,
        syncCursor: {
          ...syncCursor,
          csvTransactions: {
            lastContentHash: parsed.contentHash,
            lastFileName: safeFileName,
            importedAt: capturedAt.toISOString(),
          },
        },
      },
    });
    await tx.auditLog.create({
      data: {
        userId,
        action: "SCHWAB_TRANSACTIONS_CSV_IMPORTED",
        entityType: "ImportedFile",
        entityId: importedFile.id,
        metadata: {
          accountId: account.id,
          transactions: parsed.transactions.length,
          invalidRows: parsed.invalidRows.length,
        },
      },
    });
    return {
      duplicate: false,
      transactions: parsed.transactions.length,
      invalidRows: parsed.invalidRows.length,
      accountName: parsed.account.displayName,
    };
  });
}
