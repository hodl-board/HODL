import { describe, expect, it } from "vitest";
import type { PortfolioHolding } from "@/modules/portfolio/types";
import {
  applyOkxLivePrices,
  parseOkxTickerPush,
  type OkxLivePrice,
} from "./okx-live-prices";

const holding: PortfolioHolding = {
  id: "okx-btc",
  symbol: "BTC",
  name: "Bitcoin",
  assetType: "Crypto",
  quantity: 2,
  averageCost: 90,
  marketPrice: 100,
  marketValue: 200,
  unrealizedGain: 20,
  dailyChange: 0,
  broker: "OKX",
  account: "OKX Account",
  currency: "USDT",
  lastUpdated: "2026-07-15T00:00:00.000Z",
};

describe("OKX live prices", () => {
  it("parses a ticker push into a USDT quote", () => {
    const result = parseOkxTickerPush(
      JSON.stringify({
        arg: { channel: "tickers", instId: "BTC-USDT" },
        data: [
          {
            instId: "BTC-USDT",
            last: "105",
            open24h: "100",
            ts: "1784073600000",
          },
        ],
      }),
    );

    expect(result).toMatchObject({
      symbol: "BTC",
      instrument: "BTC-USDT",
      price: 105,
      updatedAt: "2026-07-15T00:00:00.000Z",
    });
    expect(result?.dailyChange).toBeCloseTo(0.05);
  });

  it("updates only the OKX copy when another broker holds the same symbol", () => {
    const firstradeHolding: PortfolioHolding = {
      ...holding,
      id: "firstrade-btc",
      broker: "Firstrade",
      account: "Firstrade Account",
    };
    const quote: OkxLivePrice = {
      symbol: "BTC",
      instrument: "BTC-USDT",
      price: 105,
      dailyChange: 0.05,
      updatedAt: "2026-07-15T00:00:01.000Z",
    };

    const result = applyOkxLivePrices(
      [holding, firstradeHolding],
      new Map([["BTC", quote]]),
    );

    expect(result[0]).toMatchObject({
      marketPrice: 105,
      marketValue: 210,
      unrealizedGain: 30,
      dailyChange: 0.05,
    });
    expect(result[1]).toBe(firstradeHolding);
  });

  it("ignores malformed and non-ticker messages", () => {
    expect(parseOkxTickerPush("not-json")).toBeNull();
    expect(
      parseOkxTickerPush(JSON.stringify({ event: "subscribe" })),
    ).toBeNull();
  });

  it("converts live USDT quotes into the selected base currency", () => {
    const quote: OkxLivePrice = {
      symbol: "BTC",
      instrument: "BTC-USDT",
      price: 105,
      dailyChange: 0.05,
      updatedAt: "2026-07-15T00:00:01.000Z",
    };
    const hkdHolding = {
      ...holding,
      averageCost: 90 * 7.8,
      marketPrice: 100 * 7.8,
      marketValue: 200 * 7.8,
      unrealizedGain: 20 * 7.8,
      currency: "HKD" as const,
    };

    const [result] = applyOkxLivePrices(
      [hkdHolding],
      new Map([["BTC", quote]]),
      7.8,
    );
    expect(result).toMatchObject({
      marketPrice: 819,
      marketValue: 1638,
      unrealizedGain: 234,
      currency: "HKD",
    });
  });
});
