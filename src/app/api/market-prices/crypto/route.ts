import { getServerEnv } from "@/lib/env";
import { parseOkxTickerRows } from "@/modules/market-prices/okx-live-prices";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SYMBOLS = 25;
const SYMBOL_PATTERN = /^[A-Z0-9]{1,15}$/;

export async function GET(request: Request): Promise<Response> {
  const symbols = [
    ...new Set(
      new URL(request.url).searchParams
        .get("symbols")
        ?.split(",")
        .map((symbol) => symbol.trim().toUpperCase())
        .filter((symbol) => SYMBOL_PATTERN.test(symbol)) ?? [],
    ),
  ].slice(0, MAX_SYMBOLS);
  if (symbols.length === 0) return Response.json({ prices: [] });

  try {
    const response = await fetch(
      `${getServerEnv().OKX_API_BASE_URL}/api/v5/market/tickers?instType=SPOT`,
      {
        next: { revalidate: 1 },
        signal: AbortSignal.timeout(8_000),
      },
    );
    const payload = (await response.json()) as {
      code?: string;
      data?: unknown;
    };
    if (!response.ok || payload.code !== "0") {
      return Response.json(
        { error: "Market prices are temporarily unavailable." },
        { status: 502 },
      );
    }

    const wanted = new Set(symbols);
    const prices = parseOkxTickerRows(payload.data).filter((price) =>
      wanted.has(price.symbol),
    );
    return Response.json(
      { prices, asOf: new Date().toISOString() },
      {
        headers: {
          "Cache-Control": "public, s-maxage=1, stale-while-revalidate=3",
        },
      },
    );
  } catch {
    return Response.json(
      { error: "Market prices are temporarily unavailable." },
      { status: 502 },
    );
  }
}
