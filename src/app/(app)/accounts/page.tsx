import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { BinanceConnectionCard } from "@/components/connections/binance-connection-card";
import { CoinbaseConnectionCard } from "@/components/connections/coinbase-connection-card";
import { ConnectionAccountValue } from "@/components/connections/connection-account-value";
import { FirstradeConnectionCard } from "@/components/connections/firstrade-connection-card";
import { OkxConnectionCard } from "@/components/connections/okx-connection-card";
import { SchwabConnectionCard } from "@/components/connections/schwab-connection-card";
import { getTranslations } from "@/i18n/server";
import { isMfaEnabledForCurrentUser } from "@/modules/auth/services/current-user";
import { isSchwabOAuthConfigured } from "@/modules/broker-connections/services/schwab-oauth-config";
import {
  getBinanceConnection,
  getCoinbaseConnection,
  getFirstradeConnection,
  getOkxConnection,
  getPortfolioData,
  getSchwabConnection,
} from "@/modules/portfolio/data/portfolio-dal";
import type {
  PortfolioHolding,
  SupportedCurrency,
} from "@/modules/portfolio/types";

const schwabNotices: Record<string, string> = {
  authorized:
    "Schwab authorization succeeded. Account synchronization is the next step.",
  configuration:
    "Add the Schwab Client ID, Client Secret, and exact callback URL, then restart HODL.",
  denied: "Schwab authorization was cancelled or denied.",
  invalid_state: "Schwab authorization expired. Start the connection again.",
  token_error: "Schwab could not exchange the authorization code. Try again.",
};

function AccountConnectionGroup({
  broker,
  accountCount,
  holdings,
  currency,
  children,
}: {
  broker: string;
  accountCount: number;
  holdings: PortfolioHolding[];
  currency: SupportedCurrency;
  children: ReactNode;
}) {
  return (
    <section className="grid h-full grid-rows-[auto_1fr] overflow-hidden rounded-xl border border-border/60 bg-card/35">
      <ConnectionAccountValue
        broker={broker}
        accountCount={accountCount}
        holdings={holdings}
        currency={currency}
      />
      {children}
    </section>
  );
}

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ schwab?: string }>;
}) {
  const [
    portfolio,
    binance,
    okx,
    coinbase,
    schwab,
    firstrade,
    mfaRequired,
    params,
    { t },
  ] = await Promise.all([
    getPortfolioData(),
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
  const accountCount = (broker: string) =>
    portfolio.accounts.filter((account) => account.broker === broker).length;
  const groupProps = (broker: string) => ({
    broker,
    accountCount: accountCount(broker),
    holdings: portfolio.calculationHoldings,
    currency: portfolio.baseCurrency,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("Accounts")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Balances, account connections, and synchronization in one view.")}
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
      <div className="grid items-stretch gap-4 lg:grid-cols-2 [&_[data-slot=card]]:h-full [&_[data-slot=card]]:max-w-none [&_[data-slot=card]>[data-slot=card-footer]]:mt-auto">
        <AccountConnectionGroup {...groupProps("Binance")}>
          <BinanceConnectionCard
            connection={binance}
            mfaRequired={mfaRequired}
          />
        </AccountConnectionGroup>
        <AccountConnectionGroup {...groupProps("OKX")}>
          <OkxConnectionCard connection={okx} mfaRequired={mfaRequired} />
        </AccountConnectionGroup>
        <AccountConnectionGroup {...groupProps("Coinbase")}>
          <CoinbaseConnectionCard
            connection={coinbase}
            mfaRequired={mfaRequired}
          />
        </AccountConnectionGroup>
        <AccountConnectionGroup {...groupProps("Schwab")}>
          <SchwabConnectionCard
            configured={isSchwabOAuthConfigured()}
            connection={schwab}
            mfaRequired={mfaRequired}
            notice={schwabNotice}
          />
        </AccountConnectionGroup>
        <AccountConnectionGroup {...groupProps("Firstrade")}>
          <FirstradeConnectionCard
            connection={firstrade}
            mfaRequired={mfaRequired}
          />
        </AccountConnectionGroup>
      </div>
    </div>
  );
}
