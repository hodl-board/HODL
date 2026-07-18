import {
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import { getPortfolioDataForUser } from "@/modules/portfolio/data/portfolio-dal";
import { getMarketIntelligence } from "@/modules/sentiment/services/market-intelligence";

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function GET(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }

  const portfolio = await getPortfolioDataForUser(identity.userId);
  const sentiment = await getMarketIntelligence(
    portfolio.holdings.map((holding) => ({
      symbol: holding.symbol,
      assetType: holding.assetType,
    })),
  );

  return mobileJson(
    request,
    { sentiment },
    { headers: { "Cache-Control": "private, max-age=60" } },
  );
}
