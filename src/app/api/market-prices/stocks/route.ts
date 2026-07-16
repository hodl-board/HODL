import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { FinnhubMarketDataProvider } from "@/modules/market-prices/providers/finnhub-market-data-provider";
import type { StockLivePrice } from "@/modules/market-prices/stock-live-prices";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SYMBOLS = 55;
const SYMBOL_PATTERN = /^[A-Z0-9.\-]{1,24}$/;

export async function GET(request: Request): Promise<Response> {
  try {
    const userId = await requireCurrentUserId();
    const requestedSymbols = [
      ...new Set(
        new URL(request.url).searchParams
          .get("symbols")
          ?.split(",")
          .map((symbol) => symbol.trim().toUpperCase())
          .filter((symbol) => SYMBOL_PATTERN.test(symbol)) ?? [],
      ),
    ].slice(0, MAX_SYMBOLS);
    if (requestedSymbols.length === 0) {
      return Response.json({ prices: [], asOf: new Date().toISOString() });
    }

    const env = getServerEnv();
    if (!env.FINNHUB_API_KEY) {
      return Response.json(
        { error: "Live stock prices are not configured." },
        { status: 503 },
      );
    }

    const holdings = await getDb().holding.findMany({
      where: {
        quantity: { gt: 0 },
        account: { userId, isActive: true },
        asset: {
          symbol: { in: requestedSymbols },
          type: { in: ["STOCK", "ETF"] },
        },
      },
      select: { asset: { select: { symbol: true, type: true } } },
    });
    const quoteRequests = [
      ...new Map(
        holdings.map((holding) => [
          holding.asset.symbol.toUpperCase(),
          {
            symbol: holding.asset.symbol.toUpperCase(),
            assetType:
              holding.asset.type === "ETF"
                ? ("ETF" as const)
                : ("Stock" as const),
          },
        ]),
      ).values(),
    ];
    const provider = new FinnhubMarketDataProvider(
      env.FINNHUB_API_KEY,
      env.FINNHUB_API_BASE_URL,
    );
    const prices: StockLivePrice[] = [];
    let failedSymbols = 0;
    for (const quoteRequest of quoteRequests) {
      try {
        const quote = await provider.getQuote(
          quoteRequest.symbol,
          quoteRequest.assetType,
        );
        prices.push({
          symbol: quote.symbol,
          price: quote.price,
          dailyChange: quote.dailyChange,
          updatedAt: quote.capturedAt.toISOString(),
        });
      } catch {
        failedSymbols += 1;
      }
    }

    // SWR retains the last successful response on an error. Returning an error
    // for a partial batch prevents one transient failure from blanking a quote.
    if (failedSymbols > 0) {
      return Response.json(
        { error: "One or more live stock prices are temporarily unavailable." },
        { status: 502 },
      );
    }

    return Response.json(
      { prices, asOf: new Date().toISOString() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    return Response.json(
      { error: "Live stock prices are temporarily unavailable." },
      { status: 502 },
    );
  }
}
