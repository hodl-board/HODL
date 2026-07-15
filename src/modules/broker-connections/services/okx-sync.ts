import "server-only";

import type { TransactionType } from "@prisma/client";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { OkxAdapter } from "@/modules/broker-connections/adapters/okx-adapter";
import {
  OkxApiClient,
  OkxApiError,
} from "@/modules/broker-connections/clients/okx-api-client";
import { openOkxCredentials } from "@/modules/broker-connections/services/okx-credentials";
import {
  OkxConnectionConfigurationError,
  validateOkxConnection,
} from "@/modules/broker-connections/services/okx-connection-validation";
import { calculateAverageCost } from "@/modules/portfolio/services/performance";

export interface OkxSyncResult {
  holdings: number;
  transactions: number;
  totalValue: number;
}

function safeError(error: unknown): string {
  if (error instanceof OkxApiError) {
    if (["50113", "50114", "50119"].includes(error.code ?? "")) {
      return "OKX rejected the API key, passphrase, signature, or IP allowlist.";
    }
    if (error.code === "50102") {
      return "The server clock is outside OKX's allowed window.";
    }
    if (error.status === 429 || error.code === "50011") {
      return "OKX rate limit reached. Wait before synchronizing again.";
    }
    return error.message.slice(0, 300);
  }
  if (error instanceof OkxConnectionConfigurationError) return error.message;
  if (error instanceof Error && error.name === "TimeoutError") {
    return "OKX did not respond before the request timed out.";
  }
  return "OKX synchronization failed.";
}

export async function syncOkxConnection(
  userId: string,
  connectionId: string,
): Promise<OkxSyncResult> {
  const db = getDb();
  const connection = await db.brokerConnection.findFirst({
    where: { id: connectionId, userId, broker: "OKX" },
  });
  if (!connection?.encryptedCredentials) {
    throw new Error("OKX connection credentials are unavailable.");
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
    const client = new OkxApiClient(
      openOkxCredentials(connection.encryptedCredentials),
      getServerEnv().OKX_API_BASE_URL,
      userId,
    );
    const { permissions } = await validateOkxConnection(client);
    await db.brokerConnection.update({
      where: { id: connection.id },
      data: { permissions },
    });
    const since = connection.lastSuccessfulSyncAt
      ? new Date(
          connection.lastSuccessfulSyncAt.getTime() - 24 * 60 * 60 * 1000,
        )
      : undefined;
    const adapter = new OkxAdapter(client, { since });
    const [accounts, holdings, transactions, balances] = await Promise.all([
      adapter.getAccounts(),
      adapter.getHoldings(),
      adapter.getTransactions(),
      adapter.getBalances(),
    ]);
    await db.syncJob.update({ where: { id: job.id }, data: { progress: 60 } });

    const capturedAt = new Date();
    const result = await db.$transaction(async (tx) => {
      const accountDefinition = accounts[0];
      if (!accountDefinition) throw new Error("OKX returned no account.");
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
          currency: "USDT",
          cashBalance: balance?.available ?? 0,
        },
        update: {
          name: accountDefinition.name,
          accountType: accountDefinition.type,
          cashBalance: balance?.available ?? 0,
          isActive: true,
        },
      });

      const assetIds = new Map<string, string>();
      const ensureAsset = async (symbol: string) => {
        const cached = assetIds.get(symbol);
        if (cached) return cached;
        const cash = ["USDT", "USDC", "USD"].includes(symbol);
        const asset = await tx.asset.upsert({
          where: {
            symbol_type_currency_exchange: {
              symbol,
              type: cash ? "CASH" : "CRYPTO",
              currency: "USDT",
              exchange: "OKX",
            },
          },
          create: {
            symbol,
            name: symbol,
            type: cash ? "CASH" : "CRYPTO",
            currency: "USDT",
            exchange: "OKX",
          },
          update: { name: symbol },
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
            currency: "USDT",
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
            unrealizedGain:
              holding.averageCost === null || holding.marketPrice <= 0
                ? null
                : holding.quantity *
                  (holding.marketPrice - holding.averageCost),
            dailyChange: holding.dailyChange,
            currency: "USDT",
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
              currency: "USDT",
              provider: "OKX",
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
          currency: "USDT",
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
          action: "OKX_SYNC_SUCCEEDED",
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
    return result;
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
          action: "OKX_SYNC_FAILED",
          entityType: "BrokerConnection",
          entityId: connection.id,
          metadata: { message },
        },
      }),
    ]);
    throw error;
  }
}
