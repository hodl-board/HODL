import type {
  MarketDataProvider,
  MarketQuote,
} from "@/modules/market-prices/providers/market-data-provider";
import { withApiRequestLog } from "@/modules/api-logs/api-request-logger";
import type { InvestmentAssetType } from "@/modules/portfolio/types";

interface FinnhubQuoteResponse {
  c?: number;
  d?: number;
  dp?: number;
  h?: number;
  l?: number;
  o?: number;
  pc?: number;
  t?: number;
}

export class FinnhubApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "FinnhubApiError";
  }
}

export class FinnhubMarketDataProvider implements MarketDataProvider {
  constructor(
    private readonly apiKey: string,
    private readonly baseUrl = "https://finnhub.io/api/v1",
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async getQuote(
    symbol: string,
    assetType: InvestmentAssetType,
  ): Promise<MarketQuote> {
    if (assetType !== "Stock" && assetType !== "ETF") {
      throw new FinnhubApiError(`Finnhub does not support ${assetType} here.`);
    }
    return withApiRequestLog(
      {
        provider: "FINNHUB",
        operation: "/quote",
        metadata: { symbol: symbol.slice(0, 24) },
      },
      async () => {
        const url = new URL(`${this.baseUrl.replace(/\/$/, "")}/quote`);
        url.searchParams.set("symbol", symbol);
        const response = await this.fetcher(url, {
          headers: { "X-Finnhub-Token": this.apiKey },
          signal: AbortSignal.timeout(10_000),
          cache: "no-store",
        });
        if (!response.ok) {
          throw new FinnhubApiError(
            response.status === 429
              ? "Finnhub rate limit reached."
              : `Finnhub quote request failed with HTTP ${response.status}.`,
            response.status,
          );
        }

        const data = (await response.json()) as FinnhubQuoteResponse;
        const price = Number(data.c);
        if (!Number.isFinite(price) || price <= 0) {
          throw new FinnhubApiError(
            `Finnhub returned no current price for ${symbol}.`,
          );
        }
        const timestamp = Number(data.t);
        return {
          symbol,
          assetType,
          price,
          dailyChange: Number.isFinite(Number(data.dp))
            ? Number(data.dp) / 100
            : 0,
          currency: "USD" as const,
          capturedAt:
            Number.isFinite(timestamp) && timestamp > 0
              ? new Date(timestamp * 1000)
              : new Date(),
        };
      },
    );
  }

  async getQuotes(
    requests: Array<{ symbol: string; assetType: InvestmentAssetType }>,
  ): Promise<MarketQuote[]> {
    const quotes: MarketQuote[] = [];
    for (const request of requests) {
      quotes.push(await this.getQuote(request.symbol, request.assetType));
    }
    return quotes;
  }
}
