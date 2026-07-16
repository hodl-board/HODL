import { describe, expect, it } from "vitest";
import type { PortfolioHolding } from "@/modules/portfolio/types";
import { applyStockLivePrices, type StockLivePrice } from "./stock-live-prices";

const holding: PortfolioHolding = {
  id: "schwab-nvda",
  symbol: "NVDA",
  name: "NVIDIA",
  assetType: "Stock",
  quantity: 2,
  averageCost: 90,
  marketPrice: 100,
  marketValue: 200,
  unrealizedGain: 20,
  dailyChange: 0,
  broker: "Schwab",
  account: "Schwab Account",
  currency: "USD",
  lastUpdated: "2026-07-15T00:00:00.000Z",
};

describe("stock live prices", () => {
  it("updates price, value, daily change, and open return", () => {
    const quote: StockLivePrice = {
      symbol: "NVDA",
      price: 105,
      dailyChange: 0.05,
      updatedAt: "2026-07-15T00:00:01.000Z",
    };

    const [result] = applyStockLivePrices(
      [holding],
      new Map([["NVDA", quote]]),
    );

    expect(result).toMatchObject({
      marketPrice: 105,
      marketValue: 210,
      unrealizedGain: 30,
      dailyChange: 0.05,
      lastUpdated: quote.updatedAt,
    });
  });

  it("converts USD quotes into the selected base currency", () => {
    const quote: StockLivePrice = {
      symbol: "NVDA",
      price: 105,
      dailyChange: 0.05,
      updatedAt: "2026-07-15T00:00:01.000Z",
    };
    const [result] = applyStockLivePrices(
      [
        {
          ...holding,
          averageCost: 90 * 7.8,
          currency: "HKD",
        },
      ],
      new Map([["NVDA", quote]]),
      7.8,
    );

    expect(result).toMatchObject({
      marketPrice: 819,
      marketValue: 1638,
      unrealizedGain: 234,
    });
  });

  it("does not overwrite crypto or cash holdings", () => {
    const [result] = applyStockLivePrices(
      [{ ...holding, assetType: "Crypto" }],
      new Map([
        [
          "NVDA",
          {
            symbol: "NVDA",
            price: 105,
            dailyChange: 0.05,
            updatedAt: "2026-07-15T00:00:01.000Z",
          },
        ],
      ]),
    );
    expect(result).toEqual({ ...holding, assetType: "Crypto" });
  });
});
