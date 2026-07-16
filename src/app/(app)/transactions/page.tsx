import Link from "next/link";
import { Download, Search } from "lucide-react";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { TransactionPagination } from "@/components/transactions/transaction-pagination";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getTransactionPage } from "@/modules/portfolio/data/portfolio-dal";
import {
  parseTransactionBroker,
  parseTransactionPage,
  parseTransactionSearch,
  parseTransactionType,
} from "@/modules/portfolio/services/transaction-query";
import { getTranslations } from "@/i18n/server";

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    q?: string;
    broker?: string;
    type?: string;
  }>;
}) {
  const params = await searchParams;
  const page = parseTransactionPage(params.page);
  const search = parseTransactionSearch(params.q);
  const broker = parseTransactionBroker(params.broker);
  const type = parseTransactionType(params.type);
  const [data, { t }] = await Promise.all([
    getTransactionPage({ page, search, broker, type }),
    getTranslations(),
  ]);
  const filtered = search || broker !== "all" || type !== "all";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("Transactions")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Buys, sells, income, transfers, and rewards.")}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled>
            <Download className="size-3.5" />
            {t("Export coming soon")}
          </Button>
        </div>
      </div>
      <Card className="max-w-4xl overflow-hidden border-0 bg-card/75 shadow-none">
        <CardHeader className="gap-4 border-b border-border/70">
          <div>
            <CardTitle>{t("Activity history")}</CardTitle>
            <CardDescription>
              {t("Synchronized activity from your connected accounts")}
            </CardDescription>
          </div>
          <form
            className="grid gap-2 md:grid-cols-[minmax(220px,1fr)_150px_170px_auto]"
            role="search"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={search}
                maxLength={100}
                aria-label={t("Search transactions")}
                placeholder={t("Symbol, name, or account")}
                className="h-9 pl-9"
              />
            </div>
            <select
              name="broker"
              defaultValue={broker}
              aria-label={t("Filter transactions by broker")}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">{t("All brokers")}</option>
              <option value="Binance">Binance</option>
              <option value="OKX">OKX</option>
              <option value="Coinbase">Coinbase</option>
              <option value="Schwab">Schwab</option>
              <option value="Firstrade">Firstrade</option>
            </select>
            <select
              name="type"
              defaultValue={type}
              aria-label={t("Filter transactions by activity type")}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">{t("All activity types")}</option>
              <option value="Buy">{t("Buy")}</option>
              <option value="Sell">{t("Sell")}</option>
              <option value="Dividend">{t("Dividend")}</option>
              <option value="Deposit">{t("Deposit")}</option>
              <option value="Withdrawal">{t("Withdrawal")}</option>
              <option value="Staking reward">{t("Staking reward")}</option>
              <option value="Other">{t("Other")}</option>
            </select>
            <div className="flex gap-2">
              <Button type="submit" size="sm" className="h-9">
                {t("Apply")}
              </Button>
              {filtered ? (
                <Button
                  asChild
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9"
                >
                  <Link href="/transactions">{t("Clear")}</Link>
                </Button>
              ) : null}
            </div>
          </form>
        </CardHeader>
        <CardContent className="px-4 py-4">
          <RecentTransactions
            transactions={data.transactions}
            emptyMessage={
              filtered
                ? t("No transactions match these filters.")
                : t("No synchronized transactions yet.")
            }
          />
        </CardContent>
        <TransactionPagination
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          query={{ q: search, broker, type }}
        />
      </Card>
    </div>
  );
}
