import { Building2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import { getPortfolioData } from "@/modules/portfolio/data/portfolio-dal";
import { getTranslations } from "@/i18n/server";

export default async function AccountsPage() {
  const [{ accounts }, { t }] = await Promise.all([
    getPortfolioData(),
    getTranslations(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("Accounts")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Balances and positions grouped by account.")}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {accounts.map((account) => (
          <Card key={account.name} className="border-0 bg-card/75 shadow-none">
            <CardHeader>
              <div className="mb-4 flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-muted">
                  <Building2 className="size-4" />
                </span>
              </div>
              <CardTitle>{account.name}</CardTitle>
              <CardDescription>
                {account.broker} · {account.type}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-semibold tabular-nums">
                {formatCurrency(account.value, account.currency)}
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="size-1.5 rounded-full bg-amber-400" />
                {t("Included in portfolio total")}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
