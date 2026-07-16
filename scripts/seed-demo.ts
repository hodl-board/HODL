import { loadEnvFile } from "node:process";
import { PrismaClient } from "@prisma/client";
import {
  DEMO_ACCOUNT_EMAIL,
  isDemoAccountEnabled,
} from "../src/modules/auth/services/demo-account";

const db = new PrismaClient();

async function main() {
  try {
    loadEnvFile(".env");
  } catch {
    // CI and hosted test environments normally inject variables directly.
  }

  if (!isDemoAccountEnabled()) {
    throw new Error(
      "Demo seeding is allowed only when APP_ENV=test and DEMO_ACCOUNT_ENABLED=true.",
    );
  }

  const now = new Date();

  const result = await db.$transaction(
    async (tx) => {
      const user = await tx.user.upsert({
        where: { email: DEMO_ACCOUNT_EMAIL },
        create: {
          email: DEMO_ACCOUNT_EMAIL,
          name: "HODL Demo",
          emailVerified: now,
          baseCurrency: "USD",
        },
        update: {
          name: "HODL Demo",
          emailVerified: now,
          baseCurrency: "USD",
          passwordHash: null,
          mfaSecretEncrypted: null,
          mfaPendingSecretEncrypted: null,
          mfaPendingExpiresAt: null,
          mfaEnabledAt: null,
          mfaLastUsedStep: null,
          mfaFailedAttempts: 0,
          mfaLockedUntil: null,
        },
      });

      await tx.brokerConnection.deleteMany({ where: { userId: user.id } });
      await tx.portfolioSnapshot.deleteMany({ where: { userId: user.id } });
      await tx.importedFile.deleteMany({ where: { userId: user.id } });

      const schwabConnection = await tx.brokerConnection.create({
        data: {
          userId: user.id,
          broker: "SCHWAB",
          displayName: "Charles Schwab",
          status: "CONNECTED",
          permissions: { readOnly: true, method: "DEMO" },
          lastSyncAt: now,
          lastSuccessfulSyncAt: now,
          syncCursor: {
            csvPositions: {
              asOf: now.toISOString(),
              accountExternalId: "demo:schwab",
              lastFileName: "demo-positions.csv",
            },
          },
        },
      });
      const firstradeConnection = await tx.brokerConnection.create({
        data: {
          userId: user.id,
          broker: "FIRSTRADE",
          displayName: "Firstrade · •••• 4242",
          status: "CONNECTED",
          permissions: { readOnly: true, method: "DEMO" },
          lastSyncAt: now,
          lastSuccessfulSyncAt: now,
          syncCursor: { method: "DEMO", lastFileName: "FT_CSV_4242.csv" },
        },
      });
      const schwabAccount = await tx.investmentAccount.create({
        data: {
          userId: user.id,
          brokerConnectionId: schwabConnection.id,
          externalId: "demo:schwab",
          name: "Schwab Individual · ••• 1001",
          accountType: "Individual",
          currency: "USD",
          cashBalance: 2500,
        },
      });
      const firstradeAccount = await tx.investmentAccount.create({
        data: {
          userId: user.id,
          brokerConnectionId: firstradeConnection.id,
          externalId: "demo:firstrade",
          name: "Firstrade · •••• 4242",
          accountType: "Brokerage",
          currency: "USD",
          cashBalance: 980,
        },
      });

      const assetDefinitions = [
        ["NVDA", "NVIDIA Corporation", "STOCK", "SCHWAB"],
        ["VOO", "Vanguard S&P 500 ETF", "ETF", "SCHWAB"],
        ["USD", "US Dollar", "CASH", "SCHWAB"],
        ["AAPL", "Apple Inc.", "STOCK", "FIRSTRADE"],
        ["QQQM", "Invesco NASDAQ 100 ETF", "ETF", "FIRSTRADE"],
      ] as const;
      const assets = new Map<string, string>();
      for (const [symbol, name, type, exchange] of assetDefinitions) {
        const asset = await tx.asset.upsert({
          where: {
            symbol_type_currency_exchange: {
              symbol,
              type,
              currency: "USD",
              exchange,
            },
          },
          create: { symbol, name, type, currency: "USD", exchange },
          update: { name },
        });
        assets.set(`${exchange}:${symbol}`, asset.id);
      }

      const holdings = [
        [schwabAccount.id, "SCHWAB:NVDA", 12, 120, 155, 0.012],
        [schwabAccount.id, "SCHWAB:VOO", 5, 500, 550, 0.004],
        [schwabAccount.id, "SCHWAB:USD", 2500, 1, 1, 0],
        [firstradeAccount.id, "FIRSTRADE:AAPL", 8, 190, 210, -0.003],
        [firstradeAccount.id, "FIRSTRADE:QQQM", 10, 200, 220, 0.006],
      ] as const;
      for (const [
        accountId,
        assetKey,
        quantity,
        averageCost,
        price,
        dailyChange,
      ] of holdings) {
        const assetId = assets.get(assetKey);
        if (!assetId) throw new Error(`Missing demo asset ${assetKey}.`);
        await tx.holding.create({
          data: {
            accountId,
            assetId,
            quantity,
            averageCost,
            marketPrice: price,
            marketValue: quantity * price,
            unrealizedGain: quantity * (price - averageCost),
            dailyChange,
            currency: "USD",
            sourceUpdatedAt: now,
          },
        });
      }

      const transactions = [
        [schwabAccount.id, "SCHWAB:NVDA", "BUY", 12, 120, 1440, 1.2, 95],
        [schwabAccount.id, "SCHWAB:VOO", "BUY", 5, 500, 2500, 0, 70],
        [firstradeAccount.id, "FIRSTRADE:AAPL", "BUY", 8, 190, 1520, 0, 55],
        [firstradeAccount.id, "FIRSTRADE:QQQM", "BUY", 10, 200, 2000, 0, 40],
      ] as const;
      for (const [
        accountId,
        assetKey,
        type,
        quantity,
        price,
        amount,
        fee,
        daysAgo,
      ] of transactions) {
        const assetId = assets.get(assetKey);
        if (!assetId) throw new Error(`Missing demo asset ${assetKey}.`);
        const occurredAt = new Date(now);
        occurredAt.setUTCDate(occurredAt.getUTCDate() - daysAgo);
        await tx.transaction.create({
          data: {
            accountId,
            assetId,
            externalId: `demo:${assetKey}:${type}`,
            sourceHash: `demo:${assetKey}:${type}`,
            type,
            quantity,
            unitPrice: price,
            grossAmount: amount,
            fee,
            currency: "USD",
            occurredAt,
            description: `Demo ${type.toLowerCase()} · ${assetKey.split(":")[1]}`,
          },
        });
      }

      for (let daysAgo = 90; daysAgo >= 0; daysAgo -= 5) {
        const capturedAt = new Date(now);
        capturedAt.setUTCHours(12, 0, 0, 0);
        capturedAt.setUTCDate(capturedAt.getUTCDate() - daysAgo);
        const progress = (90 - daysAgo) / 90;
        await tx.portfolioSnapshot.createMany({
          data: [
            {
              userId: user.id,
              accountId: schwabAccount.id,
              currency: "USD",
              totalValue: 6200 + progress * 910,
              costBasis: 6440,
              unrealizedGain: -240 + progress * 910,
              capturedAt,
            },
            {
              userId: user.id,
              accountId: firstradeAccount.id,
              currency: "USD",
              totalValue: 3280 + progress * 1580,
              costBasis: 4500,
              unrealizedGain: -1220 + progress * 1580,
              capturedAt,
            },
          ],
        });
      }

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "DEMO_DATA_SEEDED",
          entityType: "User",
          entityId: user.id,
          metadata: { holdings: holdings.length, accounts: 2 },
        },
      });
      return { userId: user.id, holdings: holdings.length, accounts: 2 };
    },
    {
      maxWait: 10_000,
      timeout: 30_000,
    },
  );

  console.log(
    `Demo account ready: ${DEMO_ACCOUNT_EMAIL} (${result.accounts} accounts, ${result.holdings} holdings).`,
  );
  await db.$disconnect();
}

void main().catch(async (error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  await db.$disconnect();
  process.exitCode = 1;
});
