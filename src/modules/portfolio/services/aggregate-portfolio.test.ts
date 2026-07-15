import { describe, expect, it } from "vitest";
import {
  CurrencyConverter,
  MockCurrencyRateProvider,
} from "@/modules/currency/services/currency-converter";
import type { PortfolioHolding } from "@/modules/portfolio/types";
import { aggregatePortfolio } from "./aggregate-portfolio";

const holding = (values: Partial<PortfolioHolding>): PortfolioHolding => ({
  id: "holding",
  symbol: "TEST",
  name: "Test asset",
  assetType: "Stock",
  quantity: 1,
  averageCost: 50,
  marketPrice: 100,
  marketValue: 100,
  unrealizedGain: 50,
  dailyChange: 0,
  broker: "Schwab",
  account: "Main",
  currency: "USD",
  lastUpdated: new Date().toISOString(),
  ...values,
});

describe("portfolio aggregation", () => {
  it("normalizes currencies and groups values", async () => {
    const converter = new CurrencyConverter(new MockCurrencyRateProvider());
    const result = await aggregatePortfolio(
      [
        holding({ id: "usd" }),
        holding({
          id: "hkd",
          marketValue: 780,
          unrealizedGain: null,
          currency: "HKD",
          broker: "Firstrade",
          assetType: "ETF",
        }),
      ],
      "USD",
      converter,
    );
    expect(result.totalValue).toBeCloseTo(200);
    expect(result.byBroker.Schwab).toBeCloseTo(100);
    expect(result.byBroker.Firstrade).toBeCloseTo(100);
    expect(result.missingCostBasisCount).toBe(1);
  });

  it("keeps the same symbol separate across brokers", async () => {
    const converter = new CurrencyConverter(new MockCurrencyRateProvider());
    const result = await aggregatePortfolio(
      [
        holding({
          id: "firstrade-qqqm",
          symbol: "QQQM",
          broker: "Firstrade",
          account: "Firstrade Individual",
          marketValue: 300,
        }),
        holding({
          id: "schwab-qqqm",
          symbol: "QQQM",
          broker: "Schwab",
          account: "Schwab Individual",
          marketValue: 600,
        }),
      ],
      "USD",
      converter,
    );

    expect(result.totalValue).toBe(900);
    expect(result.byBroker.Firstrade).toBe(300);
    expect(result.byBroker.Schwab).toBe(600);
  });
});
