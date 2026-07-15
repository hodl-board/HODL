export const MARKET_PRICE_ONLINE_INTERVAL_MS = 15 * 60 * 1000;
export const MARKET_PRICE_OPEN_FRESHNESS_MS = 15 * 60 * 1000;
export const MARKET_PRICE_CLOSED_FRESHNESS_MS = 4 * 60 * 60 * 1000;
export const MARKET_PRICE_LOCK_TTL_MS = 12 * 60 * 1000;
export const FINNHUB_MAX_SYMBOLS_PER_RUN = 55;
export const FINNHUB_MIN_REQUEST_SPACING_MS = 50;

interface NewYorkTime {
  weekday: string;
  hour: number;
  minute: number;
}

function newYorkTime(date: Date): NewYorkTime {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    weekday: value("weekday"),
    hour: Number(value("hour")),
    minute: Number(value("minute")),
  };
}

export function isUsRegularMarketHours(date: Date): boolean {
  const time = newYorkTime(date);
  if (time.weekday === "Sat" || time.weekday === "Sun") return false;
  const minutes = time.hour * 60 + time.minute;
  return minutes >= 9 * 60 + 30 && minutes < 16 * 60;
}

export function marketPriceFreshnessMs(date: Date): number {
  return isUsRegularMarketHours(date)
    ? MARKET_PRICE_OPEN_FRESHNESS_MS
    : MARKET_PRICE_CLOSED_FRESHNESS_MS;
}

export function isMarketPriceStale(
  now: Date,
  sourceUpdatedAt: Date,
  price: number,
): boolean {
  if (price <= 0) return true;
  return (
    now.getTime() - sourceUpdatedAt.getTime() >= marketPriceFreshnessMs(now)
  );
}

export function rankStaleMarketSymbols(
  holdings: Array<{
    symbol: string;
    sourceUpdatedAt: Date;
    price: number;
  }>,
  now: Date,
): string[] {
  const groups = new Map<
    string,
    Array<{ sourceUpdatedAt: Date; price: number }>
  >();
  for (const holding of holdings) {
    const symbol = holding.symbol.toUpperCase();
    const group = groups.get(symbol) ?? [];
    group.push(holding);
    groups.set(symbol, group);
  }

  return [...groups.entries()]
    .filter(([, entries]) =>
      entries.some((entry) =>
        isMarketPriceStale(now, entry.sourceUpdatedAt, entry.price),
      ),
    )
    .sort(
      (a, b) =>
        Math.min(...a[1].map((entry) => entry.sourceUpdatedAt.getTime())) -
        Math.min(...b[1].map((entry) => entry.sourceUpdatedAt.getTime())),
    )
    .map(([symbol]) => symbol);
}
