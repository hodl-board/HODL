import type { PortfolioHolding } from "@/modules/portfolio/types";

export interface OkxLivePrice {
  symbol: string;
  instrument: string;
  price: number;
  dailyChange: number;
  updatedAt: string;
}

export type OkxLiveStreamStatus = "connecting" | "live" | "reconnecting";

export type OkxLiveStreamEvent =
  | {
      type: "prices";
      prices: OkxLivePrice[];
    }
  | {
      type: "status";
      status: OkxLiveStreamStatus;
    };

interface OkxTickerPush {
  arg?: {
    channel?: string;
    instId?: string;
  };
  data?: Array<{
    instId?: string;
    last?: string;
    open24h?: string;
    ts?: string;
  }>;
}

function finiteNumber(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function parseOkxTickerPush(raw: string): OkxLivePrice | null {
  let payload: OkxTickerPush;
  try {
    payload = JSON.parse(raw) as OkxTickerPush;
  } catch {
    return null;
  }

  if (payload.arg?.channel !== "tickers") return null;
  const ticker = payload.data?.[0];
  const instrument = ticker?.instId || payload.arg.instId;
  if (!ticker || !instrument?.endsWith("-USDT")) return null;

  const price = finiteNumber(ticker.last);
  const open24h = finiteNumber(ticker.open24h);
  const timestamp = finiteNumber(ticker.ts);
  if (price === null || price <= 0) return null;

  return {
    symbol: instrument.slice(0, -"-USDT".length),
    instrument,
    price,
    dailyChange: open24h !== null && open24h > 0 ? price / open24h - 1 : 0,
    updatedAt: new Date(timestamp ?? Date.now()).toISOString(),
  };
}

export function applyOkxLivePrices(
  holdings: PortfolioHolding[],
  prices: ReadonlyMap<string, OkxLivePrice>,
  usdToBaseRate = 1,
): PortfolioHolding[] {
  return holdings.map((holding) => {
    if (holding.broker !== "OKX") return holding;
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
