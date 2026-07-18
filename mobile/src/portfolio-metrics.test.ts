import { describe, expect, it } from "vitest";
import { dailyGainAmount, holdingReturnRate } from "./portfolio-metrics";
import type { Holding } from "./types";

const holding: Holding = {
  id: "holding-1",
  symbol: "VOO",
  name: "Vanguard S&P 500 ETF",
  assetType: "ETF",
  quantity: 2,
  averageCost: 500,
  marketPrice: 510,
  marketValue: 1020,
  unrealizedGain: 20,
  dailyChange: -0.02,
  broker: "Schwab",
  account: "Brokerage",
  currency: "USD",
  lastUpdated: "2026-07-17T00:00:00.000Z",
};

describe("mobile portfolio metrics", () => {
  it("uses the same previous-close daily gain formula as the Web app", () => {
    expect(dailyGainAmount(980, -0.02)).toBeCloseTo(-20);
  });

  it("calculates open return from market price and average cost", () => {
    expect(holdingReturnRate(holding)).toBeCloseTo(0.02);
    expect(holdingReturnRate({ ...holding, averageCost: null })).toBeNull();
  });
});
