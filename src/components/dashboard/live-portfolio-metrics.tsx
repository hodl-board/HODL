"use client";

import { CircleDollarSign, TrendingUp, WalletCards } from "lucide-react";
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
import { useI18n } from "@/i18n/context";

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
  const currentProfitLoss = holdings.reduce(
    (sum, holding) =>
      sum +
      (holding.averageCost === null
        ? 0
        : holding.quantity * (holding.marketPrice - holding.averageCost)),
    0,
  );
  const costBasis = holdings.reduce(
    (sum, holding) =>
      sum +
      (holding.averageCost === null
        ? 0
        : holding.quantity * holding.averageCost),
    0,
  );
  return { totalValue, dailyGain, currentProfitLoss, costBasis };
}

export function LivePortfolioMetrics({
  holdings,
  currency,
}: {
  holdings: PortfolioHolding[];
  currency: SupportedCurrency;
}) {
  const { t } = useI18n();
  const liveHoldings = useLiveHoldings(holdings);
  const { totalValue, dailyGain, currentProfitLoss, costBasis } =
    portfolioMetrics(liveHoldings);
  const dailyBase = totalValue - dailyGain;
  const dailyRate = dailyBase > 0 ? dailyGain / dailyBase : 0;
  const totalProfitLossRate = costBasis > 0 ? currentProfitLoss / costBasis : 0;

  return (
    <section
      aria-label={t("Portfolio summary")}
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
    >
      <MetricCard
        featured
        label={t("Total portfolio value")}
        value={formatCurrency(totalValue, currency)}
        change={formatPercent(dailyRate)}
        helper={t("today")}
        icon={WalletCards}
      />
      <MetricCard
        label={t("Daily gain")}
        value={signedCurrency(dailyGain, currency)}
        change={formatPercent(dailyRate)}
        helper={t("vs. yesterday")}
        icon={TrendingUp}
      />
      <MetricCard
        label={t("Total profit / loss")}
        value={signedCurrency(currentProfitLoss, currency)}
        change={formatPercent(totalProfitLossRate)}
        helper={t("current holdings")}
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
  const { t } = useI18n();
  const liveHoldings = useLiveHoldings(holdings);
  const { portfolioStatus, okxStatus, stockStatus } =
    usePortfolioLivePriceStatus();
  const { totalValue, currentProfitLoss, costBasis } =
    portfolioMetrics(liveHoldings);
  const unrealizedRate = costBasis > 0 ? currentProfitLoss / costBasis : 0;
  const okxLive = okxStatus === "live";
  const stockLive = stockStatus === "live";

  return (
    <div className="mb-1 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-end gap-3">
        <p className="font-mono text-xl font-semibold tabular-nums">
          {formatCurrency(totalValue, currency)}
        </p>
        <p
          className={cn(
            "mb-0.5 text-xs",
            currentProfitLoss >= 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400",
          )}
        >
          {currentProfitLoss > 0 ? "+" : ""}
          {formatCurrency(currentProfitLoss, currency)} ·{" "}
          {formatPercent(unrealizedRate)} {t("open return")}
        </p>
      </div>
      <span className="mb-0.5 inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <span
          className={cn(
            "size-1.5 rounded-full",
            okxLive || stockLive || portfolioStatus === "current"
              ? "bg-emerald-400 animate-pulse"
              : "bg-amber-400",
          )}
        />
        {portfolioStatus === "refreshing"
          ? t("Updating prices")
          : okxLive || stockLive
            ? t("Live market prices")
            : portfolioStatus === "current"
              ? t("Prices checked just now")
              : t("Using last prices")}
      </span>
    </div>
  );
}
