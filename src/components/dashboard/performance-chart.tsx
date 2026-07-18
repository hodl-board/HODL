"use client";

import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { useLiveHoldings } from "@/components/market-prices/okx-live-price-provider";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatCurrency, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  PortfolioHistoryPoint,
  PortfolioHolding,
  SupportedCurrency,
} from "@/modules/portfolio/types";
import { useI18n } from "@/i18n/context";

type HistoryRange = "1M" | "6M" | "1Y" | "ALL";
const ranges: HistoryRange[] = ["1M", "6M", "1Y", "ALL"];

function formatDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));
}

function rangeData(
  data: PortfolioHistoryPoint[],
  range: HistoryRange,
): PortfolioHistoryPoint[] {
  if (range === "ALL" || data.length === 0) return data;
  const lastDate = new Date(`${data.at(-1)?.date}T00:00:00.000Z`);
  const cutoff = new Date(lastDate);
  if (range === "1M") cutoff.setUTCMonth(cutoff.getUTCMonth() - 1);
  else if (range === "6M") cutoff.setUTCMonth(cutoff.getUTCMonth() - 6);
  else cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  const firstIncluded = data.findIndex(
    (point) => new Date(`${point.date}T00:00:00.000Z`) >= cutoff,
  );
  if (firstIncluded <= 0) return data;
  // Keep the last point before the cutoff as the period baseline.
  return data.slice(firstIncluded - 1);
}

export function PerformanceChart({
  data,
  currency,
  holdings,
}: {
  data: PortfolioHistoryPoint[];
  currency: SupportedCurrency;
  holdings: PortfolioHolding[];
}) {
  const { t, locale } = useI18n();
  const [range, setRange] = useState<HistoryRange>("6M");
  const liveHoldings = useLiveHoldings(holdings);
  const liveValue = liveHoldings.reduce(
    (total, holding) => total + holding.marketValue,
    0,
  );
  const liveData = useMemo(() => {
    const next = [...data];
    const today = new Date().toISOString().slice(0, 10);
    const current = { date: today, value: liveValue };
    if (next.at(-1)?.date === today) next[next.length - 1] = current;
    else next.push(current);
    return next;
  }, [data, liveValue]);
  const visibleData = useMemo(
    () => rangeData(liveData, range),
    [liveData, range],
  );
  const firstValue = visibleData[0]?.value ?? 0;
  const latestValue = visibleData.at(-1)?.value ?? 0;
  const valueChange = latestValue - firstValue;
  const changeRate = firstValue > 0 ? valueChange / firstValue : 0;
  const trendColor =
    valueChange > 0
      ? "var(--trend-positive)"
      : valueChange < 0
        ? "var(--trend-negative)"
        : "var(--trend-neutral)";
  const chartConfig = {
    value: { label: "Portfolio value", color: trendColor },
  } satisfies ChartConfig;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {t("Value change")} · {range === "ALL" ? t("All time") : range}
          </p>
          <p
            className={cn(
              "mt-1 font-mono text-xs font-medium tabular-nums",
              valueChange >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400",
            )}
          >
            {valueChange > 0 ? "+" : ""}
            {formatCurrency(valueChange, currency)} ·{" "}
            {formatPercent(changeRate)}
          </p>
        </div>
        <div className="flex rounded-lg bg-muted p-0.5">
          {ranges.map((option) => (
            <Button
              key={option}
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={range === option}
              onClick={() => setRange(option)}
              className={cn(
                "h-7 rounded-md px-2.5 text-[10px] text-muted-foreground",
                range === option &&
                  "bg-card text-foreground shadow-sm hover:bg-card",
              )}
            >
              {t(option)}
            </Button>
          ))}
        </div>
      </div>
      <ChartContainer
        config={chartConfig}
        className="h-[260px] w-full aspect-auto"
      >
        <AreaChart
          data={visibleData}
          margin={{ left: -8, right: 8, top: 16, bottom: 0 }}
        >
          <defs>
            <linearGradient id="portfolio-fill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="5%"
                stopColor="var(--color-value)"
                stopOpacity={0.32}
              />
              <stop
                offset="95%"
                stopColor="var(--color-value)"
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} strokeDasharray="3 4" />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            tickFormatter={(value: string) =>
              formatDate(value, locale).replace(/, \d{4}$/, "")
            }
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={54}
            domain={["auto", "auto"]}
            tickFormatter={(value: number) =>
              formatCurrency(value, currency, true)
            }
          />
          <ChartTooltip
            cursor={{ stroke: "var(--color-value)", strokeOpacity: 0.35 }}
            content={
              <ChartTooltipContent
                indicator="line"
                labelFormatter={(_, payload) =>
                  formatDate(String(payload[0]?.payload?.date ?? ""), locale)
                }
                formatter={(value) => (
                  <span className="font-mono font-medium">
                    {formatCurrency(Number(value), currency)}
                  </span>
                )}
              />
            }
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--color-value)"
            strokeWidth={2.2}
            fill="url(#portfolio-fill)"
            activeDot={{
              r: 4,
              fill: "var(--color-value)",
              stroke: "var(--color-card)",
              strokeWidth: 2,
            }}
          />
        </AreaChart>
      </ChartContainer>
      {visibleData.length < 2 ? (
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          {t(
            "Complete history starts after every active account is captured. Partial account totals are not shown.",
          )}
        </p>
      ) : null}
    </div>
  );
}
