import type { PortfolioHolding } from "@/modules/portfolio/types";

export interface OkxLivePrice {
  symbol: string;
  instrument: string;
  price: number;
  dailyChange: number;
  updatedAt: string;
}

export type OkxLiveStreamStatus = "connecting" | "live" | "reconnecting";

interface OkxTickerRow {
  instId?: string;
  last?: string;
  open24h?: string;
  ts?: string;
}

function finiteNumber(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function parseOkxTickerRows(rows: unknown): OkxLivePrice[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((value) => {
    const ticker = value as OkxTickerRow;
    const instrument = ticker.instId;
    if (!instrument?.endsWith("-USDT")) return [];
    const price = finiteNumber(ticker.last);
    const open24h = finiteNumber(ticker.open24h);
    const timestamp = finiteNumber(ticker.ts);
    if (price === null || price <= 0) return [];
    return [
      {
        symbol: instrument.slice(0, -"-USDT".length),
        instrument,
        price,
        dailyChange: open24h !== null && open24h > 0 ? price / open24h - 1 : 0,
        updatedAt: new Date(timestamp ?? Date.now()).toISOString(),
      },
    ];
  });
}

export function applyOkxLivePrices(
  holdings: PortfolioHolding[],
  prices: ReadonlyMap<string, OkxLivePrice>,
  usdToBaseRate = 1,
): PortfolioHolding[] {
  return holdings.map((holding) => {
    if (holding.assetType !== "Crypto") return holding;
    const quote = prices.get(holding.symbol);
    if (!quote) return holding;

    const marketPrice = quote.price * usdToBaseRate;
    const marketValue = holding.quantity * marketPrice;
    return {
      ...holding,
      marketPrice,
      marketValue,
      unrealizedGain:
        holding.averageCost === null
          ? null
          : holding.quantity * (marketPrice - holding.averageCost),
      dailyChange: quote.dailyChange,
      lastUpdated: quote.updatedAt,
    };
  });
}
