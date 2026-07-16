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
  const [preferences, rates, cryptoHoldings] = await Promise.all([
    getDb().user.findUnique({
      where: { id: session.user.id },
      select: { baseCurrency: true },
    }),
    getLatestCurrencyRates(),
    getDb().holding.findMany({
      where: {
        quantity: { gt: 0 },
        asset: { type: "CRYPTO" },
        account: { userId: session.user.id, isActive: true },
      },
      select: { asset: { select: { symbol: true } } },
    }),
  ]);
  return (
    <AppShell
      user={session.user}
      loginSessionId={session.loginSessionId}
      isAdmin={isAdminEmail(session.user.email)}
      baseCurrency={preferences?.baseCurrency ?? "USD"}
      exchangeRateAsOf={rates.asOf}
      usdToBaseRate={rates.usdRates[preferences?.baseCurrency ?? "USD"]}
      cryptoSymbols={[
        ...new Set(cryptoHoldings.map((holding) => holding.asset.symbol)),
      ]}
    >
      {children}
    </AppShell>
  );
}
