import { describe, expect, it } from "vitest";
import type { PortfolioHolding } from "@/modules/portfolio/types";
import {
  applyOkxLivePrices,
  parseOkxTickerRows,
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
  it("updates every crypto copy when multiple brokers hold the same symbol", () => {
    const binanceHolding: PortfolioHolding = {
      ...holding,
      id: "binance-btc",
      broker: "Binance",
      account: "Binance Spot",
    };
    const quote: OkxLivePrice = {
      symbol: "BTC",
      instrument: "BTC-USDT",
      price: 105,
      dailyChange: 0.05,
      updatedAt: "2026-07-15T00:00:01.000Z",
    };

    const result = applyOkxLivePrices(
      [holding, binanceHolding],
      new Map([["BTC", quote]]),
    );

    expect(result[0]).toMatchObject({
      marketPrice: 105,
      marketValue: 210,
      unrealizedGain: 30,
      dailyChange: 0.05,
    });
    expect(result[1]).toMatchObject({
      marketPrice: 105,
      marketValue: 210,
      dailyChange: 0.05,
    });
  });

  it("parses the public REST ticker response", () => {
    const [result] = parseOkxTickerRows([
      {
        instId: "BTC-USDT",
        last: "105",
        open24h: "100",
        ts: "1784073600000",
      },
      { instId: "ETH-USDC", last: "2500" },
      { instId: "BAD-USDT", last: "" },
    ]);
    expect(result).toMatchObject({
      symbol: "BTC",
      instrument: "BTC-USDT",
      price: 105,
      updatedAt: "2026-07-15T00:00:00.000Z",
    });
    expect(result?.dailyChange).toBeCloseTo(0.05);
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
