import { describe, expect, it } from "vitest";
import {
  CurrencyConverter,
  MockCurrencyRateProvider,
} from "./currency-converter";

describe("currency conversion", () => {
  it("converts through the provider rate", async () => {
    const converter = new CurrencyConverter(new MockCurrencyRateProvider());
    await expect(converter.convert(100, "USD", "HKD")).resolves.toBe(780);
    await expect(converter.convert(720, "CNY", "USD")).resolves.toBe(100);
  });

  it("does not ask for a rate when currencies match", async () => {
    const converter = new CurrencyConverter({
      getRate: async () => {
        throw new Error("should not run");
      },
    });
    await expect(converter.convert(42, "USDT", "USDT")).resolves.toBe(42);
  });
});
