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

export default async function DashboardPage() {
  const [session, portfolio] = await Promise.all([auth(), getPortfolioData()]);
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
                ? "Live overview"
                : "No live connection"}
            </Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Good afternoon{firstName ? `, ${firstName}` : ""}.
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s how your portfolio is moving today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <p className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
            <Clock3 className="size-3" />
            {portfolio.lastSyncAt
              ? `Synced ${portfolio.lastSyncLabel}`
              : "Not synchronized yet"}
          </p>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="border-border/70 bg-card/50"
          >
            <Link href="/connections">
              <RefreshCw className="size-3.5" />
              Manage sync
            </Link>
          </Button>
        </div>
      </div>

      <LivePortfolioMetrics
        holdings={portfolio.holdings}
        realizedGain={portfolioSummary.realizedGain}
        currency={portfolio.baseCurrency}
      />

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.65fr)]">
        <Card className="border-0 bg-card/75 shadow-none">
          <CardHeader>
            <CardTitle>Portfolio performance</CardTitle>
            <CardDescription>
              Combined market value across all accounts
            </CardDescription>
            <CardAction>
              <div className="flex rounded-lg bg-muted p-0.5 text-[10px]">
                <span className="rounded-md px-2 py-1 text-muted-foreground">
                  1M
                </span>
                <span className="rounded-md bg-card px-2 py-1 text-foreground shadow-sm">
                  6M
                </span>
                <span className="rounded-md px-2 py-1 text-muted-foreground">
                  1Y
                </span>
              </div>
            </CardAction>
          </CardHeader>
          <CardContent>
            <LivePortfolioValue
              holdings={portfolio.holdings}
              realizedGain={portfolioSummary.realizedGain}
              currency={portfolio.baseCurrency}
            />
            <PerformanceChart
              data={portfolio.history}
              currency={portfolio.baseCurrency}
            />
          </CardContent>
        </Card>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card className="border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>Asset allocation</CardTitle>
              <CardDescription>By current market value</CardDescription>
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
              <CardTitle>Broker allocation</CardTitle>
              <CardDescription>Exposure by platform</CardDescription>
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
          <CardTitle>Top holdings</CardTitle>
          <CardDescription>Sorted by current market value</CardDescription>
          <CardAction>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground"
            >
              <Link href="/holdings">
                View all <ArrowUpRight className="size-3" />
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
            <CardTitle>Recent transactions</CardTitle>
            <CardDescription>
              Activity across your connected accounts
            </CardDescription>
            <CardAction>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
              >
                <Link href="/transactions">
                  View all <ArrowUpRight className="size-3" />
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
            <CardTitle>Connection health</CardTitle>
            <CardDescription>
              Data sources and last successful sync
            </CardDescription>
            <CardAction>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
              >
                <Link href="/connections">
                  Manage <ArrowUpRight className="size-3" />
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
