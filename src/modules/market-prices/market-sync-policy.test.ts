import { describe, expect, it } from "vitest";
import {
  MARKET_PRICE_CLOSED_FRESHNESS_MS,
  MARKET_PRICE_OPEN_FRESHNESS_MS,
  isMarketPriceStale,
  isUsRegularMarketHours,
  marketPriceFreshnessMs,
  rankStaleMarketSymbols,
} from "./market-sync-policy";

describe("market price sync policy", () => {
  it("recognizes regular New York market hours", () => {
    expect(isUsRegularMarketHours(new Date("2026-07-15T14:00:00.000Z"))).toBe(
      true,
    );
    expect(isUsRegularMarketHours(new Date("2026-07-15T21:00:00.000Z"))).toBe(
      false,
    );
    expect(isUsRegularMarketHours(new Date("2026-07-18T14:00:00.000Z"))).toBe(
      false,
    );
  });

  it("uses a longer cache while the market is closed", () => {
    expect(marketPriceFreshnessMs(new Date("2026-07-15T14:00:00.000Z"))).toBe(
      MARKET_PRICE_OPEN_FRESHNESS_MS,
    );
    expect(marketPriceFreshnessMs(new Date("2026-07-15T21:00:00.000Z"))).toBe(
      MARKET_PRICE_CLOSED_FRESHNESS_MS,
    );
  });

  it("always refreshes unavailable prices", () => {
    const now = new Date("2026-07-15T14:00:00.000Z");
    expect(isMarketPriceStale(now, now, 0)).toBe(true);
  });

  it("deduplicates symbols shared by multiple users and prioritizes the oldest", () => {
    const now = new Date("2026-07-15T14:00:00.000Z");
    expect(
      rankStaleMarketSymbols(
        [
          {
            symbol: "NVDA",
            sourceUpdatedAt: new Date("2026-07-15T13:00:00.000Z"),
            price: 200,
          },
          {
            symbol: "nvda",
            sourceUpdatedAt: new Date("2026-07-15T13:30:00.000Z"),
            price: 200,
          },
          {
            symbol: "VOO",
            sourceUpdatedAt: new Date("2026-07-15T12:00:00.000Z"),
            price: 600,
          },
        ],
        now,
      ),
    ).toEqual(["VOO", "NVDA"]);
  });
});
