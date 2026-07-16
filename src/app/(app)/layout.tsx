import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/layout/app-shell";
import { getDb } from "@/lib/db";
import { isAdminEmail } from "@/modules/admin/services/admin-access";
import { isMfaRequiredForSession } from "@/modules/auth/services/current-user";
import { getLatestCurrencyRates } from "@/modules/currency/services/latest-currency-rates";

export default async function ApplicationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (
    await isMfaRequiredForSession({
      userId: session.user.id,
      loginSessionId: session.loginSessionId,
    })
  ) {
    redirect("/mfa?callbackUrl=/dashboard");
  }
  const [preferences, rates, livePriceHoldings] = await Promise.all([
    getDb().user.findUnique({
      where: { id: session.user.id },
      select: { baseCurrency: true },
    }),
    getLatestCurrencyRates(),
    getDb().holding.findMany({
      where: {
        quantity: { gt: 0 },
        asset: { type: { in: ["CRYPTO", "STOCK", "ETF"] } },
        account: { userId: session.user.id, isActive: true },
      },
      select: { asset: { select: { symbol: true, type: true } } },
    }),
  ]);
  return (
    <AppShell
      user={session.user}
      loginSessionId={session.loginSessionId}
      isAdmin={isAdminEmail(session.user.email)}
      usdToBaseRate={rates.usdRates[preferences?.baseCurrency ?? "USD"]}
      cryptoSymbols={[
        ...new Set(
          livePriceHoldings
            .filter((holding) => holding.asset.type === "CRYPTO")
            .map((holding) => holding.asset.symbol),
        ),
      ]}
      stockSymbols={[
        ...new Set(
          livePriceHoldings
            .filter(
              (holding) =>
                holding.asset.type === "STOCK" || holding.asset.type === "ETF",
            )
            .map((holding) => holding.asset.symbol),
        ),
      ]}
    >
      {children}
    </AppShell>
  );
}
