import Link from "next/link";
import { auth } from "@/auth";
import {
  ArrowUpRight,
  CircleDollarSign,
  Clock3,
  Coins,
  RefreshCw,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import { AllocationChart } from "@/components/dashboard/allocation-chart";
import { BrokerAllocation } from "@/components/dashboard/broker-allocation";
import { ConnectionStatus } from "@/components/dashboard/connection-status";
import { MetricCard } from "@/components/dashboard/metric-card";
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
import { formatCurrency, formatPercent } from "@/lib/format";
import {
  assetAllocation,
  brokerAllocation,
  connectionSummaries,
  mockHoldings,
  portfolioHistory,
  portfolioSummary,
  recentTransactions,
} from "@/modules/portfolio/data/mock-portfolio";

export default async function DashboardPage() {
  const session = await auth();
  const firstName = session?.user?.name?.trim().split(/\s+/)[0];
  const totalGain =
    portfolioSummary.unrealizedGain + portfolioSummary.realizedGain;
  const costBasis =
    portfolioSummary.totalValue - portfolioSummary.unrealizedGain;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-primary/20 bg-primary/8 text-[10px] text-primary"
            >
              <span className="size-1.5 rounded-full bg-primary" /> Live
              overview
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
            Synced 2 minutes ago
          </p>
          <Button
            variant="outline"
            size="sm"
            className="border-border/70 bg-card/50"
          >
            <RefreshCw className="size-3.5" />
            Sync all
          </Button>
        </div>
      </div>

      <section
        aria-label="Portfolio summary"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          featured
          label="Total portfolio value"
          value={formatCurrency(portfolioSummary.totalValue)}
          change={formatPercent(
            portfolioSummary.dailyGain /
              (portfolioSummary.totalValue - portfolioSummary.dailyGain),
          )}
          helper="today"
          icon={WalletCards}
        />
        <MetricCard
          label="Daily gain"
          value={`+${formatCurrency(portfolioSummary.dailyGain)}`}
          change={formatPercent(
            portfolioSummary.dailyGain /
              (portfolioSummary.totalValue - portfolioSummary.dailyGain),
          )}
          helper="vs. yesterday"
          icon={TrendingUp}
        />
        <MetricCard
          label="Total gain"
          value={`+${formatCurrency(totalGain)}`}
          change={formatPercent(totalGain / costBasis)}
          helper="all time"
          icon={CircleDollarSign}
        />
        <MetricCard
          label="Unrealized gain"
          value={`+${formatCurrency(portfolioSummary.unrealizedGain)}`}
          helper={`${formatCurrency(portfolioSummary.realizedGain)} realized`}
          icon={Coins}
        />
      </section>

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
            <div className="mb-1 flex items-end gap-3">
              <p className="font-mono text-xl font-semibold tabular-nums">
                {formatCurrency(portfolioSummary.totalValue)}
              </p>
              <p className="mb-0.5 text-xs text-emerald-400">
                +$13,298.22 · 24.6%
              </p>
            </div>
            <PerformanceChart data={portfolioHistory} />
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
                data={assetAllocation}
                total={portfolioSummary.totalValue}
              />
            </CardContent>
          </Card>
          <Card className="border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>Broker allocation</CardTitle>
              <CardDescription>Exposure by platform</CardDescription>
            </CardHeader>
            <CardContent>
              <BrokerAllocation data={brokerAllocation} />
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
          <HoldingsTable holdings={mockHoldings} compact />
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
            <RecentTransactions transactions={recentTransactions} />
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
            <ConnectionStatus connections={connectionSummaries} />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
