import { describe, expect, it, vi } from "vitest";
import {
  FinnhubApiError,
  FinnhubMarketDataProvider,
} from "./finnhub-market-data-provider";

describe("Finnhub market data provider", () => {
  it("maps a current quote without putting the key in the URL", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ c: 250, dp: 1.5, t: 1_700_000_000 }), {
        status: 200,
      }),
    );
    const provider = new FinnhubMarketDataProvider(
      "secret-key",
      "https://finnhub.test/api/v1",
      fetcher,
    );

    await expect(provider.getQuote("NVDA", "Stock")).resolves.toMatchObject({
      symbol: "NVDA",
      price: 250,
      dailyChange: 0.015,
      currency: "USD",
    });
    const [url, options] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).not.toContain("secret-key");
    expect(options?.headers).toEqual({ "X-Finnhub-Token": "secret-key" });
  });

  it("surfaces rate limiting", async () => {
    const provider = new FinnhubMarketDataProvider(
      "key",
      "https://finnhub.test/api/v1",
      vi.fn(async () => new Response("", { status: 429 })),
    );
    await expect(provider.getQuote("VOO", "ETF")).rejects.toMatchObject({
      status: 429,
    } satisfies Partial<FinnhubApiError>);
  });
});
