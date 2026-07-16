import { Info } from "lucide-react";
import { BinanceConnectionCard } from "@/components/connections/binance-connection-card";
import { CoinbaseConnectionCard } from "@/components/connections/coinbase-connection-card";
import { FirstradeConnectionCard } from "@/components/connections/firstrade-connection-card";
import { OkxConnectionCard } from "@/components/connections/okx-connection-card";
import { SchwabConnectionCard } from "@/components/connections/schwab-connection-card";
import { isSchwabOAuthConfigured } from "@/modules/broker-connections/services/schwab-oauth-config";
import { isMfaEnabledForCurrentUser } from "@/modules/auth/services/current-user";
import {
  getBinanceConnection,
  getCoinbaseConnection,
  getFirstradeConnection,
  getOkxConnection,
  getSchwabConnection,
} from "@/modules/portfolio/data/portfolio-dal";
import { getTranslations } from "@/i18n/server";

const schwabNotices: Record<string, string> = {
  authorized:
    "Schwab authorization succeeded. Account synchronization is the next step.",
  configuration:
    "Add the Schwab Client ID, Client Secret, and exact callback URL, then restart HODL.",
  denied: "Schwab authorization was cancelled or denied.",
  invalid_state: "Schwab authorization expired. Start the connection again.",
  token_error: "Schwab could not exchange the authorization code. Try again.",
};

export default async function ConnectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ schwab?: string }>;
}) {
  const [
    binance,
    okx,
    coinbase,
    schwab,
    firstrade,
    mfaRequired,
    params,
    { t },
  ] = await Promise.all([
    getBinanceConnection(),
    getOkxConnection(),
    getCoinbaseConnection(),
    getSchwabConnection(),
    getFirstradeConnection(),
    isMfaEnabledForCurrentUser(),
    searchParams,
    getTranslations(),
  ]);
  const schwabNotice = params.schwab
    ? t(schwabNotices[params.schwab] ?? "")
    : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("Broker connections")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Bring every account into one secure, read-only view.")}
        </p>
      </div>
      <div className="flex max-w-3xl items-start gap-2 rounded-lg border border-primary/15 bg-primary/5 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <p>
          {t(
            "HODL never requests trading or withdrawal permissions. Credentials are encrypted before they are stored and are never sent to the browser. Binance, OKX, and Coinbase sync once after sign-in and every 15 minutes while this app is visible and online.",
          )}
        </p>
      </div>
      <div className="grid items-stretch gap-4 lg:grid-cols-2 [&>[data-slot=card]]:h-full [&>[data-slot=card]]:max-w-none [&>[data-slot=card]>[data-slot=card-footer]]:mt-auto">
        <BinanceConnectionCard connection={binance} mfaRequired={mfaRequired} />
        <OkxConnectionCard connection={okx} mfaRequired={mfaRequired} />
        <CoinbaseConnectionCard
          connection={coinbase}
          mfaRequired={mfaRequired}
        />
        <SchwabConnectionCard
          configured={isSchwabOAuthConfigured()}
          connection={schwab}
          mfaRequired={mfaRequired}
          notice={schwabNotice}
        />
        <FirstradeConnectionCard
          connection={firstrade}
          mfaRequired={mfaRequired}
        />
      </div>
    </div>
  );
}
