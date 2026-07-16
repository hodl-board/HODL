import "server-only";

import type { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import {
  diffPositions,
  summarizePositionDiff,
  type PositionDiff,
} from "@/modules/imports/services/import-position-diff";
import { parseSchwabPositionsCsv } from "@/modules/imports/services/schwab-positions-csv";

export interface SchwabPositionsImportResult {
  duplicate: boolean;
  positions: number;
  invalidRows: number;
  accountName: string;
}

export interface SchwabPositionsImportPreview {
  accountName: string;
  accountExternalId: string;
  contentHash: string;
  asOf: string;
  diff: PositionDiff;
  summary: string[];
}

function jsonObject(
  value: Prisma.JsonValue | null,
): Record<string, Prisma.JsonValue> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, Prisma.JsonValue>)
    : {};
}

function lastPositionsSnapshotAt(
  syncCursor: Prisma.JsonValue | null,
): Date | null {
  const positions = jsonObject(jsonObject(syncCursor).csvPositions ?? null);
  const asOf =
    typeof positions.asOf === "string" ? new Date(positions.asOf) : null;
  return asOf && !Number.isNaN(asOf.getTime()) ? asOf : null;
}

function assertNoInvalidRows(
  parsed: ReturnType<typeof parseSchwabPositionsCsv>,
) {
  if (parsed.invalidRows.length > 0) {
    throw new Error(
      `Import blocked: ${parsed.invalidRows.length} invalid Schwab position row${parsed.invalidRows.length === 1 ? "" : "s"}. Fix or re-export the file before replacing the current holdings.`,
    );
  }
}

async function assertSnapshotIsCurrent(
  userId: string,
  asOf: Date,
): Promise<void> {
  const connection = await getDb().brokerConnection.findUnique({
    where: {
      userId_broker_displayName: {
        userId,
        broker: "SCHWAB",
        displayName: "Charles Schwab",
      },
    },
    select: { syncCursor: true },
  });
  const lastAsOf = lastPositionsSnapshotAt(connection?.syncCursor ?? null);
  if (lastAsOf && asOf.getTime() < lastAsOf.getTime()) {
    throw new Error(
      `Import blocked: this Schwab snapshot is from ${asOf.toLocaleString("en-US")} and is older than the current snapshot from ${lastAsOf.toLocaleString("en-US")}.`,
    );
  }
}

export async function previewSchwabPositionsCsvFile(
  userId: string,
  csv: string,
): Promise<SchwabPositionsImportPreview> {
  const parsed = parseSchwabPositionsCsv(csv);
  assertNoInvalidRows(parsed);
  await assertSnapshotIsCurrent(userId, parsed.asOf);
  const account = await getDb().investmentAccount.findFirst({
    where: { userId, externalId: parsed.account.externalId },
    include: { holdings: { include: { asset: true } } },
  });
  const diff = diffPositions(
    account?.holdings.map((holding) => ({
      symbol: holding.asset.symbol,
      assetType: holding.asset.type,
      quantity: Number(holding.quantity),
      averageCost:
        holding.averageCost === null ? null : Number(holding.averageCost),
    })) ?? [],
    parsed.positions.map((position) => ({
      symbol: position.symbol,
      assetType: position.assetType,
      quantity: position.quantity,
      averageCost: position.averageCost,
    })),
  );
  return {
    accountName: parsed.account.displayName,
    accountExternalId: parsed.account.externalId,
    contentHash: parsed.contentHash,
    asOf: parsed.asOf.toISOString(),
    diff,
    summary: summarizePositionDiff(diff),
  };
}

export async function importSchwabPositionsCsvFile(
  userId: string,
  fileName: string,
  csv: string,
): Promise<SchwabPositionsImportResult> {
  const parsed = parseSchwabPositionsCsv(csv);
  assertNoInvalidRows(parsed);
  if (parsed.positions.length === 0) {
    throw new Error("No importable Schwab positions were found.");
  }
  await assertSnapshotIsCurrent(userId, parsed.asOf);

  const db = getDb();
  const importType = "SCHWAB_POSITIONS_SNAPSHOT";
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
      positions: existingImport.validRows,
      invalidRows: existingImport.invalidRows,
      accountName: parsed.account.displayName,
    };
  }

  const safeFileName = fileName.slice(0, 255);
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
        validRows: parsed.positions.length,
        invalidRows: parsed.invalidRows.length,
        mapping: {
          headers: parsed.headers,
          format: "Schwab positions snapshot",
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
        validRows: parsed.positions.length,
        invalidRows: parsed.invalidRows.length,
        mapping: {
          headers: parsed.headers,
          format: "Schwab positions snapshot",
        },
        errorSummary:
          parsed.invalidRows.length > 0
            ? { rows: parsed.invalidRows }
            : undefined,
      },
    });

    const existingConnection = await tx.brokerConnection.findUnique({
      where: {
        userId_broker_displayName: {
          userId,
          broker: "SCHWAB",
          displayName: "Charles Schwab",
        },
      },
    });
    const connection = existingConnection
      ? existingConnection
      : await tx.brokerConnection.create({
          data: {
            userId,
            broker: "SCHWAB",
            displayName: "Charles Schwab",
            status: "PENDING",
            permissions: { readOnly: true, method: "CSV" },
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
        cashBalance: parsed.cashBalance,
      },
      update: {
        name: parsed.account.displayName,
        accountType: parsed.account.accountType,
        cashBalance: parsed.cashBalance,
        isActive: true,
      },
    });

    const assetIds = new Map<string, string>();
    for (const position of parsed.positions) {
      const cacheKey = `${position.symbol}:${position.assetType}`;
      let assetId = assetIds.get(cacheKey);
      if (!assetId) {
        const asset = await tx.asset.upsert({
          where: {
            symbol_type_currency_exchange: {
              symbol: position.symbol,
              type: position.assetType,
              currency: "USD",
              exchange: "SCHWAB",
            },
          },
          create: {
            symbol: position.symbol,
            name: position.name,
            type: position.assetType,
            currency: "USD",
            exchange: "SCHWAB",
          },
          update: { name: position.name },
        });
        assetId = asset.id;
        assetIds.set(cacheKey, assetId);
      }
    }

    await tx.holding.deleteMany({ where: { accountId: account.id } });
    for (const position of parsed.positions) {
      const assetId = assetIds.get(`${position.symbol}:${position.assetType}`);
      if (!assetId)
        throw new Error(`Schwab asset ${position.symbol} is missing.`);
      await tx.holding.create({
        data: {
          accountId: account.id,
          assetId,
          quantity: position.quantity,
          averageCost: position.averageCost,
          marketPrice: position.price,
          marketValue: position.marketValue,
          unrealizedGain: position.unrealizedGain,
          dailyChange: position.dailyChange,
          currency: "USD",
          sourceUpdatedAt: parsed.asOf,
        },
      });
      await tx.marketPrice.upsert({
        where: {
          assetId_provider_capturedAt: {
            assetId,
            provider: "SCHWAB_CSV",
            capturedAt: parsed.asOf,
          },
        },
        create: {
          assetId,
          price: position.price,
          currency: "USD",
          provider: "SCHWAB_CSV",
          capturedAt: parsed.asOf,
        },
        update: { price: position.price },
      });
    }

    const totalValue = parsed.positions.reduce(
      (sum, position) => sum + position.marketValue,
      0,
    );
    const costBasis = parsed.positions.reduce(
      (sum, position) =>
        sum +
        (position.averageCost === null
          ? position.assetType === "CASH"
            ? position.marketValue
            : 0
          : position.averageCost * position.quantity),
      0,
    );
    const unrealizedGain = parsed.positions.reduce(
      (sum, position) => sum + (position.unrealizedGain ?? 0),
      0,
    );
    await tx.portfolioSnapshot.upsert({
      where: {
        userId_accountId_currency_capturedAt: {
          userId,
          accountId: account.id,
          currency: "USD",
          capturedAt: parsed.asOf,
        },
      },
      create: {
        userId,
        accountId: account.id,
        currency: "USD",
        totalValue,
        costBasis,
        unrealizedGain,
        capturedAt: parsed.asOf,
      },
      update: { totalValue, costBasis, unrealizedGain },
    });
    await tx.importedFile.update({
      where: { id: importedFile.id },
      data: { status: "IMPORTED" },
    });
    const syncCursor = jsonObject(connection.syncCursor);
    await tx.brokerConnection.update({
      where: { id: connection.id },
      data: {
        status: "CONNECTED",
        lastSyncAt: parsed.asOf,
        lastSuccessfulSyncAt: parsed.asOf,
        lastError: null,
        syncCursor: {
          ...syncCursor,
          csvPositions: {
            lastContentHash: parsed.contentHash,
            lastFileName: safeFileName,
            asOf: parsed.asOf.toISOString(),
            accountExternalId: parsed.account.externalId,
          },
        },
      },
    });
    await tx.auditLog.create({
      data: {
        userId,
        action: "SCHWAB_POSITIONS_CSV_IMPORTED",
        entityType: "ImportedFile",
        entityId: importedFile.id,
        metadata: {
          accountId: account.id,
          positions: parsed.positions.length,
          invalidRows: parsed.invalidRows.length,
          asOf: parsed.asOf.toISOString(),
        },
      },
    });

    return {
      duplicate: false,
      positions: parsed.positions.length,
      invalidRows: parsed.invalidRows.length,
      accountName: parsed.account.displayName,
    };
  });
}
