import {
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import { getMobilePortfolioSnapshotForUser } from "@/modules/mobile-api/mobile-portfolio-snapshot";

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function GET(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const portfolio = await getMobilePortfolioSnapshotForUser(identity.userId);
  return mobileJson(
    request,
    { holdings: portfolio.holdings, baseCurrency: portfolio.baseCurrency },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
