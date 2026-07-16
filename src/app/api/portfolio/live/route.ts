import { getLivePortfolioHoldingPrices } from "@/modules/portfolio/data/portfolio-dal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const payload = await getLivePortfolioHoldingPrices();
    return Response.json(payload, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    return Response.json(
      { error: "Live portfolio prices are temporarily unavailable." },
      { status: 500 },
    );
  }
}
