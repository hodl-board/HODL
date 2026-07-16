"use client";

import { CircleDollarSign, Coins, TrendingUp, WalletCards } from "lucide-react";
import { MetricCard } from "@/components/dashboard/metric-card";
import {
  useLiveHoldings,
  usePortfolioLivePriceStatus,
} from "@/components/market-prices/okx-live-price-provider";
import { formatCurrency, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { calculateDailyGainAmount } from "@/modules/portfolio/services/performance";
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
  const dailyGain = holdings.reduce(
    (sum, holding) =>
      sum + calculateDailyGainAmount(holding.marketValue, holding.dailyChange),
    0,
  );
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
  const liveHoldings = useLiveHoldings(holdings);
  const { totalValue, dailyGain, unrealizedGain } =
    portfolioMetrics(liveHoldings);
  const costBasis = totalValue - unrealizedGain;
  const dailyBase = totalValue - dailyGain;
  const dailyRate = dailyBase > 0 ? dailyGain / dailyBase : 0;
  const unrealizedRate = costBasis > 0 ? unrealizedGain / costBasis : 0;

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
        label="Unrealized gain"
        value={signedCurrency(unrealizedGain, currency)}
        change={formatPercent(unrealizedRate)}
        helper="open positions"
        icon={Coins}
      />
      <MetricCard
        label="Realized gain"
        value={signedCurrency(realizedGain, currency)}
        helper="completed trades"
        icon={CircleDollarSign}
      />
    </section>
  );
}

export function LivePortfolioValue({
  holdings,
  currency,
}: {
  holdings: PortfolioHolding[];
  currency: SupportedCurrency;
}) {
  const liveHoldings = useLiveHoldings(holdings);
  const { portfolioStatus, okxStatus } = usePortfolioLivePriceStatus();
  const { totalValue, unrealizedGain } = portfolioMetrics(liveHoldings);
  const costBasis = totalValue - unrealizedGain;
  const unrealizedRate = costBasis > 0 ? unrealizedGain / costBasis : 0;
  const okxLive = okxStatus === "live";

  return (
    <div className="mb-1 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-end gap-3">
        <p className="font-mono text-xl font-semibold tabular-nums">
          {formatCurrency(totalValue, currency)}
        </p>
        <p
          className={cn(
            "mb-0.5 text-xs",
            unrealizedGain >= 0 ? "text-emerald-400" : "text-rose-400",
          )}
        >
          {unrealizedGain > 0 ? "+" : ""}
          {formatCurrency(unrealizedGain, currency)} ·{" "}
          {formatPercent(unrealizedRate)} open return
        </p>
      </div>
      <span className="mb-0.5 inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <span
          className={cn(
            "size-1.5 rounded-full",
            okxLive || portfolioStatus === "current"
              ? "bg-emerald-400 animate-pulse"
              : "bg-amber-400",
          )}
        />
        {portfolioStatus === "refreshing"
          ? "Updating prices"
          : okxLive
            ? "Live OKX · prices checked"
            : portfolioStatus === "current"
              ? "Prices checked just now"
              : "Using last prices"}
      </span>
    </div>
  );
}
