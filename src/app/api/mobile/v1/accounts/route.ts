import {
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import {
  getBinanceConnectionForUser,
  getCoinbaseConnectionForUser,
  getFirstradeConnectionForUser,
  getOkxConnectionForUser,
  getSchwabConnectionForUser,
} from "@/modules/portfolio/data/portfolio-dal";
import { getMobilePortfolioSnapshotForUser } from "@/modules/mobile-api/mobile-portfolio-snapshot";

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function GET(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const [
    portfolio,
    binanceConnection,
    okxConnection,
    coinbaseConnection,
    schwabConnection,
    firstradeConnection,
  ] = await Promise.all([
    getMobilePortfolioSnapshotForUser(identity.userId),
    getBinanceConnectionForUser(identity.userId),
    getOkxConnectionForUser(identity.userId),
    getCoinbaseConnectionForUser(identity.userId),
    getSchwabConnectionForUser(identity.userId),
    getFirstradeConnectionForUser(identity.userId),
  ]);
  return mobileJson(
    request,
    {
      accounts: portfolio.accounts,
      baseCurrency: portfolio.baseCurrency,
      binanceConnection,
      okxConnection,
      coinbaseConnection,
      schwabConnection,
      firstradeConnection,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
