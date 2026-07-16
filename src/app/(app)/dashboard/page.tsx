import Link from "next/link";
import { auth } from "@/auth";
import { ArrowUpRight, Clock3, RefreshCw } from "lucide-react";
import { AllocationChart } from "@/components/dashboard/allocation-chart";
import { BrokerAllocation } from "@/components/dashboard/broker-allocation";
import { ConnectionStatus } from "@/components/dashboard/connection-status";
import {
  LivePortfolioMetrics,
  LivePortfolioValue,
} from "@/components/dashboard/live-portfolio-metrics";
import { PerformanceChart } from "@/components/dashboard/performance-chart";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { HoldingsTable } from "@/components/holdings/holdings-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getPortfolioData } from "@/modules/portfolio/data/portfolio-dal";
import { getTranslations } from "@/i18n/server";

export default async function DashboardPage() {
  const [session, portfolio, { t, locale }] = await Promise.all([
    auth(),
    getPortfolioData(),
    getTranslations(),
  ]);
  const firstName = session?.user?.name?.trim().split(/\s+/)[0];
  const portfolioSummary = portfolio.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-primary/20 bg-primary/8 text-[10px] text-primary"
            >
              <span className="size-1.5 rounded-full bg-primary" />
              {portfolio.connections.some((connection) => connection.connected)
                ? t("Live overview")
                : t("No live connection")}
            </Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("Good afternoon{name}.", {
              name: firstName
                ? locale === "zh-CN"
                  ? `，${firstName}`
                  : `, ${firstName}`
                : "",
            })}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Here's how your portfolio is moving today.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <p className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
            <Clock3 className="size-3" />
            {portfolio.lastSyncAt
              ? t("Synced {time}", { time: t(portfolio.lastSyncLabel) })
              : t("Not synchronized yet")}
          </p>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-border/70 bg-card/50"
          >
            <Link href="/connections">
              <RefreshCw className="size-3.5" />
              {t("Manage sync")}
            </Link>
          </Button>
        </div>
      </div>

      <LivePortfolioMetrics
        holdings={portfolio.calculationHoldings}
        currency={portfolio.baseCurrency}
      />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.65fr)]">
        <Card className="border-0 bg-card/75 shadow-none">
          <CardHeader>
            <CardTitle>{t("Portfolio performance")}</CardTitle>
            <CardDescription>
              {t("Combined market value across all accounts")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LivePortfolioValue
              holdings={portfolio.calculationHoldings}
              currency={portfolio.baseCurrency}
            />
            <PerformanceChart
              data={portfolio.history}
              currency={portfolio.baseCurrency}
              holdings={portfolio.calculationHoldings}
            />
          </CardContent>
        </Card>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card className="border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>{t("Asset allocation")}</CardTitle>
              <CardDescription>{t("By current market value")}</CardDescription>
            </CardHeader>
            <CardContent>
              <AllocationChart
                data={portfolio.assetAllocation}
                total={portfolioSummary.totalValue}
                currency={portfolio.baseCurrency}
              />
            </CardContent>
          </Card>
          <Card className="border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>{t("Broker allocation")}</CardTitle>
              <CardDescription>{t("Exposure by platform")}</CardDescription>
            </CardHeader>
            <CardContent>
              <BrokerAllocation
                data={portfolio.brokerAllocation}
                currency={portfolio.baseCurrency}
              />
            </CardContent>
          </Card>
        </div>
      </section>

      <Card className="border-0 bg-card/75 shadow-none">
        <CardHeader>
          <CardTitle>{t("Top holdings")}</CardTitle>
          <CardDescription>
            {t("Sorted by current market value")}
          </CardDescription>
          <CardAction>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
            >
              <Link href="/holdings">
                {t("View all")} <ArrowUpRight className="size-3" />
              </Link>
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="px-0">
          <HoldingsTable holdings={portfolio.holdings} compact />
        </CardContent>
      </Card>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="border-0 bg-card/75 shadow-none">
          <CardHeader>
            <CardTitle>{t("Recent transactions")}</CardTitle>
            <CardDescription>
              {t("Activity across your connected accounts")}
            </CardDescription>
            <CardAction>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
              >
                <Link href="/transactions">
                  {t("View all")} <ArrowUpRight className="size-3" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <RecentTransactions
              transactions={portfolio.transactions.slice(0, 8)}
            />
          </CardContent>
        </Card>
        <Card className="border-0 bg-card/75 shadow-none">
          <CardHeader>
            <CardTitle>{t("Connection health")}</CardTitle>
            <CardDescription>
              {t("Data sources and last successful sync")}
            </CardDescription>
            <CardAction>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
              >
                <Link href="/connections">
                  {t("Manage")} <ArrowUpRight className="size-3" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ConnectionStatus connections={portfolio.connections} />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
