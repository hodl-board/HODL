import "server-only";

import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import {
  FinnhubApiError,
  FinnhubMarketDataProvider,
} from "@/modules/market-prices/providers/finnhub-market-data-provider";
import {
  FINNHUB_MAX_SYMBOLS_PER_RUN,
  FINNHUB_MIN_REQUEST_SPACING_MS,
  MARKET_PRICE_LOCK_TTL_MS,
  rankStaleMarketSymbols,
} from "@/modules/market-prices/market-sync-policy";

const PROVIDER = "FINNHUB";

interface GlobalStockPriceSyncResult {
  status: "completed" | "locked" | "unconfigured";
  eligibleSymbols: number;
  requestedSymbols: number;
  updatedSymbols: number;
  updatedHoldings: number;
  failedSymbols: number;
  deferredSymbols: number;
}

type HoldingForQuote = Awaited<ReturnType<typeof loadEligibleHoldings>>[number];

async function loadEligibleHoldings() {
  return getDb().holding.findMany({
    where: {
      quantity: { gt: 0 },
      account: { isActive: true },
      asset: {
        currency: "USD",
        type: { in: ["STOCK", "ETF"] },
      },
    },
    select: {
      id: true,
      assetId: true,
      quantity: true,
      averageCost: true,
      marketPrice: true,
      sourceUpdatedAt: true,
      asset: { select: { symbol: true, type: true } },
    },
  });
}

function groupBySymbol(holdings: HoldingForQuote[]) {
  const groups = new Map<string, HoldingForQuote[]>();
  for (const holding of holdings) {
    const symbol = holding.asset.symbol.toUpperCase();
    const group = groups.get(symbol) ?? [];
    group.push(holding);
    groups.set(symbol, group);
  }
  return groups;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function acquireGlobalLock(now: Date): Promise<boolean> {
  const db = getDb();
  await db.marketSyncState.upsert({
    where: { provider: PROVIDER },
    create: { provider: PROVIDER },
    update: {},
  });
  const acquired = await db.marketSyncState.updateMany({
    where: {
      provider: PROVIDER,
      OR: [{ lockExpiresAt: null }, { lockExpiresAt: { lte: now } }],
    },
    data: {
      lastStartedAt: now,
      lockExpiresAt: new Date(now.getTime() + MARKET_PRICE_LOCK_TTL_MS),
      lastError: null,
    },
  });
  return acquired.count === 1;
}

async function releaseGlobalLock(error: string | null): Promise<void> {
  const completedAt = new Date();
  await getDb().marketSyncState.update({
    where: { provider: PROVIDER },
    data: {
      lastCompletedAt: completedAt,
      lockExpiresAt: completedAt,
      lastError: error,
    },
  });
}

export async function syncGlobalStockPrices(): Promise<GlobalStockPriceSyncResult> {
  const env = getServerEnv();
  if (!env.FINNHUB_API_KEY) {
    return {
      status: "unconfigured",
      eligibleSymbols: 0,
      requestedSymbols: 0,
      updatedSymbols: 0,
      updatedHoldings: 0,
      failedSymbols: 0,
      deferredSymbols: 0,
    };
  }

  const now = new Date();
  if (!(await acquireGlobalLock(now))) {
    return {
      status: "locked",
      eligibleSymbols: 0,
      requestedSymbols: 0,
      updatedSymbols: 0,
      updatedHoldings: 0,
      failedSymbols: 0,
      deferredSymbols: 0,
    };
  }

  let failureSummary: string | null = null;
  try {
    const holdings = await loadEligibleHoldings();
    const groups = groupBySymbol(holdings);
    const staleSymbols = rankStaleMarketSymbols(
      holdings.map((holding) => ({
        symbol: holding.asset.symbol,
        sourceUpdatedAt: holding.sourceUpdatedAt,
        price: Number(holding.marketPrice),
      })),
      now,
    );
    const selectedGroups = staleSymbols
      .slice(0, FINNHUB_MAX_SYMBOLS_PER_RUN)
      .flatMap((symbol) => {
        const symbolHoldings = groups.get(symbol);
        return symbolHoldings ? ([[symbol, symbolHoldings]] as const) : [];
      });
    const provider = new FinnhubMarketDataProvider(
      env.FINNHUB_API_KEY,
      env.FINNHUB_API_BASE_URL,
    );
    let updatedSymbols = 0;
    let updatedHoldings = 0;
    let failedSymbols = 0;
    let requestedSymbols = 0;
    const errors: string[] = [];

    for (const [symbol, symbolHoldings] of selectedGroups) {
      requestedSymbols += 1;
      try {
        const assetType =
          symbolHoldings[0]?.asset.type === "ETF" ? "ETF" : "Stock";
        const quote = await provider.getQuote(symbol, assetType);
        const capturedAt = new Date();
        const assetIds = [
          ...new Set(symbolHoldings.map((holding) => holding.assetId)),
        ];
        await getDb().$transaction([
          ...symbolHoldings.map((holding) => {
            const quantity = Number(holding.quantity);
            const averageCost =
              holding.averageCost === null ? null : Number(holding.averageCost);
            return getDb().holding.update({
              where: { id: holding.id },
              data: {
                marketPrice: quote.price,
                marketValue: quantity * quote.price,
                unrealizedGain:
                  averageCost === null
                    ? null
                    : quantity * (quote.price - averageCost),
                dailyChange: quote.dailyChange,
                sourceUpdatedAt: capturedAt,
              },
            });
          }),
          ...assetIds.map((assetId) =>
            getDb().marketPrice.create({
              data: {
                assetId,
                price: quote.price,
                currency: "USD",
                provider: PROVIDER,
                capturedAt,
              },
            }),
          ),
        ]);
        updatedSymbols += 1;
        updatedHoldings += symbolHoldings.length;
      } catch (error) {
        failedSymbols += 1;
        const message =
          error instanceof Error
            ? `${symbol}: ${error.message}`
            : `${symbol}: failed`;
        errors.push(message.slice(0, 160));
        if (error instanceof FinnhubApiError && error.status === 429) break;
      }
      if (requestedSymbols < selectedGroups.length) {
        await wait(FINNHUB_MIN_REQUEST_SPACING_MS);
      }
    }

    failureSummary = errors.length > 0 ? errors.slice(0, 5).join("; ") : null;
    return {
      status: "completed",
      eligibleSymbols: groups.size,
      requestedSymbols,
      updatedSymbols,
      updatedHoldings,
      failedSymbols,
      deferredSymbols: Math.max(0, staleSymbols.length - requestedSymbols),
    };
  } catch (error) {
    failureSummary =
      error instanceof Error
        ? error.message.slice(0, 500)
        : "Market sync failed.";
    throw error;
  } finally {
    await releaseGlobalLock(failureSummary);
  }
}
