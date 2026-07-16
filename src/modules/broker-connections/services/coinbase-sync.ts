import "server-only";

import type { TransactionType } from "@prisma/client";
import { getDb } from "@/lib/db";
import { CoinbaseAdapter } from "@/modules/broker-connections/adapters/coinbase-adapter";
import {
  CoinbaseApiClient,
  CoinbaseApiError,
} from "@/modules/broker-connections/clients/coinbase-api-client";
import {
  CoinbaseConnectionConfigurationError,
  validateCoinbaseConnection,
} from "@/modules/broker-connections/services/coinbase-connection-validation";
import { openCoinbaseCredentials } from "@/modules/broker-connections/services/coinbase-credentials";
import { calculateAverageCost } from "@/modules/portfolio/services/performance";

export interface CoinbaseSyncResult {
  holdings: number;
  transactions: number;
  totalValue: number;
}

function safeError(error: unknown): string {
  if (error instanceof CoinbaseApiError) {
    if (error.status === 401 || error.status === 403) {
      return "Coinbase rejected the API key, signature, permission, or IP allowlist.";
    }
    if (error.status === 429) {
      return "Coinbase rate limit reached. Wait before synchronizing again.";
    }
    return error.message.slice(0, 300);
  }
  if (error instanceof CoinbaseConnectionConfigurationError)
    return error.message;
  if (error instanceof Error && error.name === "TimeoutError") {
    return "Coinbase did not respond before the request timed out.";
  }
  return "Coinbase synchronization failed.";
}

export async function syncCoinbaseConnection(
  userId: string,
  connectionId: string,
): Promise<CoinbaseSyncResult> {
  const db = getDb();
  const connection = await db.brokerConnection.findFirst({
    where: { id: connectionId, userId, broker: "COINBASE" },
  });
  if (!connection?.encryptedCredentials) {
    throw new Error("Coinbase connection credentials are unavailable.");
  }

  const job = await db.syncJob.create({
    data: {
      brokerConnectionId: connection.id,
      status: "RUNNING",
      progress: 5,
      startedAt: new Date(),
    },
  });

  try {
    const client = new CoinbaseApiClient(
      openCoinbaseCredentials(connection.encryptedCredentials),
      userId,
    );
    const { permissions } = await validateCoinbaseConnection(client);
    await db.brokerConnection.update({
      where: { id: connection.id },
      data: { permissions },
    });
    const since = connection.lastSuccessfulSyncAt
      ? new Date(
          connection.lastSuccessfulSyncAt.getTime() - 24 * 60 * 60 * 1000,
        )
      : undefined;
    const adapter = new CoinbaseAdapter(client, { since });
    const [accounts, holdings, transactions, balances] = await Promise.all([
      adapter.getAccounts(),
      adapter.getHoldings(),
      adapter.getTransactions(),
      adapter.getBalances(),
    ]);
    await db.syncJob.update({ where: { id: job.id }, data: { progress: 60 } });

    const capturedAt = new Date();
    return await db.$transaction(async (tx) => {
      const accountDefinition = accounts[0];
      if (!accountDefinition) throw new Error("Coinbase returned no account.");
      const balance = balances.find(
        (item) => item.externalAccountId === accountDefinition.externalId,
      );
      const account = await tx.investmentAccount.upsert({
        where: {
          brokerConnectionId_externalId: {
            brokerConnectionId: connection.id,
            externalId: accountDefinition.externalId,
          },
        },
        create: {
          userId,
          brokerConnectionId: connection.id,
          externalId: accountDefinition.externalId,
          name: accountDefinition.name,
          accountType: accountDefinition.type,
          currency: "USD",
          cashBalance: balance?.available ?? 0,
        },
        update: {
          name: accountDefinition.name,
          accountType: accountDefinition.type,
          cashBalance: balance?.available ?? 0,
          isActive: true,
        },
      });

      const holdingTypes = new Map(
        holdings.map((holding) => [holding.symbol, holding.assetType]),
      );
      const assetIds = new Map<string, string>();
      const ensureAsset = async (symbol: string) => {
        const cached = assetIds.get(symbol);
        if (cached) return cached;
        const cash =
          holdingTypes.get(symbol) === "Cash" ||
          ["USD", "USDC", "USDT"].includes(symbol);
        const asset = await tx.asset.upsert({
          where: {
            symbol_type_currency_exchange: {
              symbol,
              type: cash ? "CASH" : "CRYPTO",
              currency: "USD",
              exchange: "COINBASE",
            },
          },
          create: {
            symbol,
            name:
              holdings.find((holding) => holding.symbol === symbol)?.name ??
              symbol,
            type: cash ? "CASH" : "CRYPTO",
            currency: "USD",
            exchange: "COINBASE",
          },
          update: {
            name:
              holdings.find((holding) => holding.symbol === symbol)?.name ??
              symbol,
          },
        });
        assetIds.set(symbol, asset.id);
        return asset.id;
      };

      for (const transaction of transactions) {
        const assetId = transaction.symbol
          ? await ensureAsset(transaction.symbol)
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
            type: transaction.type as TransactionType,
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
            type: transaction.type as TransactionType,
            quantity: transaction.quantity,
            unitPrice: transaction.unitPrice,
            grossAmount: transaction.amount,
            fee: transaction.fee,
            occurredAt: transaction.occurredAt,
            description: transaction.description,
          },
        });
      }

      const currentAssetIds: string[] = [];
      for (const holding of holdings) {
        const assetId = await ensureAsset(holding.symbol);
        currentAssetIds.push(assetId);
        await tx.holding.upsert({
          where: { accountId_assetId: { accountId: account.id, assetId } },
          create: {
            accountId: account.id,
            assetId,
            quantity: holding.quantity,
            averageCost: holding.averageCost,
            marketPrice: holding.marketPrice,
            marketValue: holding.quantity * holding.marketPrice,
            unrealizedGain: null,
            dailyChange: holding.dailyChange,
            currency: "USD",
            sourceUpdatedAt: capturedAt,
          },
          update: {
            quantity: holding.quantity,
            marketPrice: holding.marketPrice,
            marketValue: holding.quantity * holding.marketPrice,
            dailyChange: holding.dailyChange,
            sourceUpdatedAt: capturedAt,
          },
        });
        if (holding.marketPrice > 0) {
          await tx.marketPrice.create({
            data: {
              assetId,
              price: holding.marketPrice,
              currency: "USD",
              provider: "COINBASE",
              capturedAt,
            },
          });
        }
      }
      await tx.holding.deleteMany({
        where: {
          accountId: account.id,
          ...(currentAssetIds.length > 0
            ? { assetId: { notIn: currentAssetIds } }
            : {}),
        },
      });

      const storedHoldings = await tx.holding.findMany({
        where: { accountId: account.id },
      });
      for (const holding of storedHoldings) {
        const costTransactions = await tx.transaction.findMany({
          where: {
            accountId: account.id,
            assetId: holding.assetId,
            type: { in: ["BUY", "SELL"] },
            quantity: { not: null },
            unitPrice: { not: null },
          },
          orderBy: { occurredAt: "asc" },
        });
        let averageCost: number | null = null;
        try {
          averageCost = calculateAverageCost(
            costTransactions.map((transaction) => ({
              type: transaction.type as "BUY" | "SELL",
              quantity: Number(transaction.quantity),
              unitPrice: Number(transaction.unitPrice),
              fee: Number(transaction.fee),
            })),
          ).averageCost;
        } catch {
          averageCost = null;
        }
        await tx.holding.update({
          where: { id: holding.id },
          data: {
            averageCost,
            unrealizedGain:
              averageCost === null || Number(holding.marketPrice) <= 0
                ? null
                : Number(holding.quantity) *
                  (Number(holding.marketPrice) - averageCost),
          },
        });
      }

      const totalValue = holdings.reduce(
        (sum, holding) => sum + holding.quantity * holding.marketPrice,
        0,
      );
      const allHoldings = await tx.holding.findMany({
        where: { account: { userId } },
      });
      await tx.portfolioSnapshot.create({
        data: {
          userId,
          accountId: account.id,
          currency: "USD",
          totalValue,
          unrealizedGain: allHoldings.reduce(
            (sum, holding) => sum + Number(holding.unrealizedGain ?? 0),
            0,
          ),
          capturedAt,
        },
      });
      await tx.brokerConnection.update({
        where: { id: connection.id },
        data: {
          status: "CONNECTED",
          lastSyncAt: capturedAt,
          lastSuccessfulSyncAt: capturedAt,
          lastError: null,
        },
      });
      await tx.syncJob.update({
        where: { id: job.id },
        data: { status: "SUCCEEDED", progress: 100, completedAt: capturedAt },
      });
      await tx.auditLog.create({
        data: {
          userId,
          action: "COINBASE_SYNC_SUCCEEDED",
          entityType: "BrokerConnection",
          entityId: connection.id,
          metadata: {
            holdings: holdings.length,
            transactions: transactions.length,
          },
        },
      });
      return {
        holdings: holdings.length,
        transactions: transactions.length,
        totalValue,
      };
    });
  } catch (error) {
    const message = safeError(error);
    await db.$transaction([
      db.brokerConnection.update({
        where: { id: connection.id },
        data: { status: "ERROR", lastSyncAt: new Date(), lastError: message },
      }),
      db.syncJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          completedAt: new Date(),
          errorCode: error instanceof Error ? error.name : "SyncError",
          errorMessage: message,
        },
      }),
      db.auditLog.create({
        data: {
          userId,
          action: "COINBASE_SYNC_FAILED",
          entityType: "BrokerConnection",
          entityId: connection.id,
          metadata: { message },
        },
      }),
    ]);
    throw error;
  }
}
