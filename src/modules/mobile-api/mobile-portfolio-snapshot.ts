import "server-only";

import { getServerEnv } from "@/lib/env";
import { currencyRate } from "@/modules/currency/services/currency-rates";
import { getLatestCurrencyRates } from "@/modules/currency/services/latest-currency-rates";
import {
  applyOkxLivePrices,
  parseOkxTickerRows,
  type OkxLivePrice,
} from "@/modules/market-prices/okx-live-prices";
import { FinnhubMarketDataProvider } from "@/modules/market-prices/providers/finnhub-market-data-provider";
import {
  applyStockLivePrices,
  type StockLivePrice,
} from "@/modules/market-prices/stock-live-prices";
import { getPortfolioDataForUser } from "@/modules/portfolio/data/portfolio-dal";
import { calculateDailyGainAmount } from "@/modules/portfolio/services/performance";
import type {
  AllocationSlice,
  PortfolioHolding,
} from "@/modules/portfolio/types";

async function stockPrices(
  holdings: PortfolioHolding[],
): Promise<StockLivePrice[]> {
  const env = getServerEnv();
  if (!env.FINNHUB_API_KEY) return [];
  const requests = [
    ...new Map(
      holdings
        .filter(
          (holding) =>
            holding.assetType === "Stock" || holding.assetType === "ETF",
        )
        .map((holding) => [
          holding.symbol.toUpperCase(),
          {
            symbol: holding.symbol.toUpperCase(),
            assetType: holding.assetType,
          },
        ]),
    ).values(),
  ];
  const provider = new FinnhubMarketDataProvider(
    env.FINNHUB_API_KEY,
    env.FINNHUB_API_BASE_URL,
  );
  const prices: StockLivePrice[] = [];
  for (const request of requests) {
    try {
      const quote = await provider.getQuote(request.symbol, request.assetType);
      prices.push({
        symbol: quote.symbol,
        price: quote.price,
        dailyChange: quote.dailyChange,
        updatedAt: quote.capturedAt.toISOString(),
      });
    } catch {
      // Match the Web UI: retain the last synchronized value if a quote fails.
    }
  }
  return prices;
}

async function cryptoPrices(
  holdings: PortfolioHolding[],
): Promise<OkxLivePrice[]> {
  const symbols = new Set(
    holdings
      .filter((holding) => holding.assetType === "Crypto")
      .map((holding) => holding.symbol.toUpperCase()),
  );
  if (symbols.size === 0) return [];
  try {
    const response = await fetch(
      `${getServerEnv().OKX_API_BASE_URL}/api/v5/market/tickers?instType=SPOT`,
      { cache: "no-store", signal: AbortSignal.timeout(8_000) },
    );
    const payload = (await response.json()) as {
      code?: string;
      data?: unknown;
    };
    if (!response.ok || payload.code !== "0") return [];
    return parseOkxTickerRows(payload.data).filter((price) =>
      symbols.has(price.symbol),
    );
  } catch {
    return [];
  }
}

function applyPrices(
  holdings: PortfolioHolding[],
  stocks: StockLivePrice[],
  crypto: OkxLivePrice[],
  usdToBaseRate: number,
) {
  return applyOkxLivePrices(
    applyStockLivePrices(
      holdings,
      new Map(stocks.map((price) => [price.symbol.toUpperCase(), price])),
      usdToBaseRate,
    ),
    new Map(crypto.map((price) => [price.symbol.toUpperCase(), price])),
    usdToBaseRate,
  );
}

function refreshedAllocation(
  current: AllocationSlice[],
  holdings: PortfolioHolding[],
  group: (holding: PortfolioHolding) => string,
): AllocationSlice[] {
  const colors = new Map(current.map((slice) => [slice.name, slice.color]));
  const values = new Map<string, number>();
  for (const holding of holdings) {
    const name = group(holding);
    values.set(name, (values.get(name) ?? 0) + holding.marketValue);
  }
  return [...values.entries()]
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], index) => ({
      name,
      value,
      color:
        colors.get(name) ??
        ["#f59e0b", "#6366f1", "#38bdf8", "#34d399"][index % 4]!,
    }));
}

export async function getMobilePortfolioSnapshotForUser(userId: string) {
  const [portfolio, rates] = await Promise.all([
    getPortfolioDataForUser(userId),
    getLatestCurrencyRates(),
  ]);
  const [stocks, crypto] = await Promise.all([
    stockPrices(portfolio.calculationHoldings),
    cryptoPrices(portfolio.calculationHoldings),
  ]);
  const usdToBaseRate = currencyRate("USD", portfolio.baseCurrency, rates);
  const calculationHoldings = applyPrices(
    portfolio.calculationHoldings,
    stocks,
    crypto,
    usdToBaseRate,
  );
  const holdings = applyPrices(
    portfolio.holdings,
    stocks,
    crypto,
    usdToBaseRate,
  );
  const totalValue = calculationHoldings.reduce(
    (sum, holding) => sum + holding.marketValue,
    0,
  );
  const dailyGain = calculationHoldings.reduce(
    (sum, holding) =>
      sum + calculateDailyGainAmount(holding.marketValue, holding.dailyChange),
    0,
  );
  const unrealizedGain = calculationHoldings.reduce(
    (sum, holding) => sum + (holding.unrealizedGain ?? 0),
    0,
  );
  const costBasis = calculationHoldings.reduce(
    (sum, holding) =>
      sum +
      (holding.averageCost === null
        ? 0
        : holding.quantity * holding.averageCost),
    0,
  );
  const dailyBase = totalValue - dailyGain;
  const today = new Date().toISOString().slice(0, 10);
  const history = [...portfolio.history];
  const currentPoint = { date: today, value: totalValue };
  if (history.at(-1)?.date === today)
    history[history.length - 1] = currentPoint;
  else history.push(currentPoint);

  const liveAccountValues = new Map<string, number>();
  for (const holding of calculationHoldings) {
    const key = `${holding.broker}\u0000${holding.account}`;
    liveAccountValues.set(
      key,
      (liveAccountValues.get(key) ?? 0) + holding.marketValue,
    );
  }

  return {
    ...portfolio,
    summary: {
      totalValue,
      dailyGain,
      dailyRate: dailyBase > 0 ? dailyGain / dailyBase : 0,
      unrealizedGain,
      unrealizedRate: costBasis > 0 ? unrealizedGain / costBasis : 0,
    },
    holdings,
    calculationHoldings,
    accounts: portfolio.accounts.map((account) => ({
      ...account,
      value:
        liveAccountValues.get(`${account.broker}\u0000${account.name}`) ?? 0,
    })),
    history,
    assetAllocation: refreshedAllocation(
      portfolio.assetAllocation,
      calculationHoldings,
      (holding) => holding.assetType,
    ),
    brokerAllocation: refreshedAllocation(
      portfolio.brokerAllocation,
      calculationHoldings,
      (holding) => holding.broker,
    ),
    marketPricesLive: stocks.length + crypto.length > 0,
    marketUpdatedAt: new Date().toISOString(),
  };
}
