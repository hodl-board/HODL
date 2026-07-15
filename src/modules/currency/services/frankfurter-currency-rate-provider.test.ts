import { describe, expect, it, vi } from "vitest";
import {
  FrankfurterApiError,
  FrankfurterCurrencyRateProvider,
} from "./frankfurter-currency-rate-provider";

describe("Frankfurter currency rate provider", () => {
  it("loads CNY and HKD in one USD-based request", async () => {
    const fetcher = vi.fn(async (input: URL | RequestInfo) => {
      void input;
      return Response.json({
        amount: 1,
        base: "USD",
        date: "2026-07-14",
        rates: { CNY: 6.7801, HKD: 7.8375 },
      });
    });
    const provider = new FrankfurterCurrencyRateProvider(
      "https://rates.example/v1",
      fetcher as typeof fetch,
    );

    await expect(provider.getLatestUsdRates()).resolves.toEqual({
      asOf: "2026-07-14",
      CNY: 6.7801,
      HKD: 7.8375,
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain(
      "base=USD&symbols=CNY%2CHKD",
    );
  });

  it("rejects invalid rates", async () => {
    const provider = new FrankfurterCurrencyRateProvider(undefined, (async () =>
      Response.json({
        base: "USD",
        date: "2026-07-14",
        rates: { CNY: 0, HKD: 7.8 },
      })) as typeof fetch);
    await expect(provider.getLatestUsdRates()).rejects.toBeInstanceOf(
      FrankfurterApiError,
    );
  });
});
