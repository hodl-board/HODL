"use client";

import { CircleDollarSign, Coins, TrendingUp, WalletCards } from "lucide-react";
import { MetricCard } from "@/components/dashboard/metric-card";
import { useOkxLiveHoldings } from "@/components/market-prices/okx-live-price-provider";
import { formatCurrency, formatPercent } from "@/lib/format";
import type { PortfolioHolding } from "@/modules/portfolio/types";
import type { SupportedCurrency } from "@/modules/portfolio/types";

function signedCurrency(value: number, currency: SupportedCurrency): string {
  const formatted = formatCurrency(value, currency);
  return value > 0 ? `+${formatted}` : formatted;
}

function portfolioMetrics(holdings: PortfolioHolding[]) {
  const totalValue = holdings.reduce(
    (sum, holding) => sum + holding.marketValue,
    0,
  );
  const dailyGain = holdings.reduce((sum, holding) => {
    if (holding.dailyChange <= -1) return sum;
    const previousValue = holding.marketValue / (1 + holding.dailyChange);
    return sum + holding.marketValue - previousValue;
  }, 0);
  const unrealizedGain = holdings.reduce(
    (sum, holding) => sum + (holding.unrealizedGain ?? 0),
    0,
  );
  return { totalValue, dailyGain, unrealizedGain };
}

export function LivePortfolioMetrics({
  holdings,
  realizedGain,
  currency,
}: {
  holdings: PortfolioHolding[];
  realizedGain: number;
  currency: SupportedCurrency;
}) {
  const liveHoldings = useOkxLiveHoldings(holdings);
  const { totalValue, dailyGain, unrealizedGain } =
    portfolioMetrics(liveHoldings);
  const totalGain = unrealizedGain + realizedGain;
  const costBasis = totalValue - unrealizedGain;
  const dailyBase = totalValue - dailyGain;
  const dailyRate = dailyBase > 0 ? dailyGain / dailyBase : 0;
  const totalRate = costBasis > 0 ? totalGain / costBasis : 0;

  return (
    <section
      aria-label="Portfolio summary"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <MetricCard
        featured
        label="Total portfolio value"
        value={formatCurrency(totalValue, currency)}
        change={formatPercent(dailyRate)}
        helper="today"
        icon={WalletCards}
      />
      <MetricCard
        label="Daily gain"
        value={signedCurrency(dailyGain, currency)}
        change={formatPercent(dailyRate)}
        helper="vs. yesterday"
        icon={TrendingUp}
      />
      <MetricCard
        label="Total gain"
        value={signedCurrency(totalGain, currency)}
        change={formatPercent(totalRate)}
        helper="all time"
        icon={CircleDollarSign}
      />
      <MetricCard
        label="Unrealized gain"
        value={signedCurrency(unrealizedGain, currency)}
        helper={`${formatCurrency(realizedGain, currency)} realized`}
        icon={Coins}
      />
    </section>
  );
}

export function LivePortfolioValue({
  holdings,
  realizedGain,
  currency,
}: {
  holdings: PortfolioHolding[];
  realizedGain: number;
  currency: SupportedCurrency;
}) {
  const liveHoldings = useOkxLiveHoldings(holdings);
  const { totalValue, unrealizedGain } = portfolioMetrics(liveHoldings);
  const totalGain = unrealizedGain + realizedGain;
  const costBasis = totalValue - unrealizedGain;
  const totalRate = costBasis > 0 ? totalGain / costBasis : 0;

  return (
    <div className="mb-1 flex items-end gap-3">
      <p className="font-mono text-xl font-semibold tabular-nums">
        {formatCurrency(totalValue, currency)}
      </p>
      <p className="mb-0.5 text-xs text-emerald-400">
        {formatCurrency(totalGain, currency)} · {formatPercent(totalRate)}
      </p>
    </div>
  );
}
