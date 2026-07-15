import { describe, expect, it } from "vitest";
import type { LatestCurrencyRates } from "./latest-currency-rates";
import { convertCurrencyAmount, currencyRate } from "./currency-rates";

const rates: LatestCurrencyRates = {
  asOf: "2026-07-14",
  source: "live",
  usdRates: { USD: 1, USDT: 1, CNY: 6.8, HKD: 7.8 },
};

describe("latest currency rates", () => {
  it("converts through USD reference rates", () => {
    expect(convertCurrencyAmount(100, "USD", "HKD", rates)).toBe(780);
    expect(convertCurrencyAmount(680, "CNY", "USD", rates)).toBe(100);
    expect(currencyRate("CNY", "HKD", rates)).toBeCloseTo(7.8 / 6.8);
  });

  it("treats USDT as one USD", () => {
    expect(convertCurrencyAmount(10, "USDT", "CNY", rates)).toBe(68);
    expect(currencyRate("USDT", "USD", rates)).toBe(1);
  });
});
