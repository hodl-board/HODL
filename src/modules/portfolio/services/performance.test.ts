import { describe, expect, it } from "vitest";
import {
  calculateAllocation,
  calculateAverageCost,
  calculateDailyGainAmount,
  calculateTotalReturn,
  calculateUnrealizedGain,
} from "./performance";

describe("portfolio performance calculations", () => {
  it("uses weighted average cost and adds buy fees to cost basis", () => {
    const result = calculateAverageCost([
      { type: "BUY", quantity: 10, unitPrice: 100, fee: 5 },
      { type: "BUY", quantity: 5, unitPrice: 130, fee: 2.5 },
    ]);
    expect(result.quantity).toBe(15);
    expect(result.costBasis).toBe(1657.5);
    expect(result.averageCost).toBeCloseTo(110.5);
  });

  it("calculates realized gain with average cost and deducts sell fees", () => {
    const result = calculateAverageCost([
      { type: "BUY", quantity: 10, unitPrice: 100 },
      { type: "SELL", quantity: 4, unitPrice: 125, fee: 3 },
    ]);
    expect(result.quantity).toBe(6);
    expect(result.averageCost).toBe(100);
    expect(result.realizedGain).toBe(97);
  });

  it("does not invent unrealized gain when cost basis is missing", () => {
    expect(calculateUnrealizedGain(2, null, 300)).toBeNull();
    expect(calculateUnrealizedGain(2, 250, 300)).toBe(100);
  });

  it("returns allocation ratios and guards a zero total", () => {
    expect(calculateAllocation({ crypto: 75, stocks: 25 })).toEqual({
      crypto: 0.75,
      stocks: 0.25,
    });
    expect(calculateAllocation({ crypto: 0, stocks: 0 })).toEqual({
      crypto: 0,
      stocks: 0,
    });
  });

  it("calculates total return against net contributions", () => {
    expect(calculateTotalReturn(1200, 1000)).toBeCloseTo(0.2);
    expect(calculateTotalReturn(1200, 0)).toBeNull();
  });

  it("turns a daily percentage into the matching value change", () => {
    expect(calculateDailyGainAmount(110, 0.1)).toBeCloseTo(10);
    expect(calculateDailyGainAmount(90, -0.1)).toBeCloseTo(-10);
    expect(calculateDailyGainAmount(100, -1)).toBe(0);
  });
});
