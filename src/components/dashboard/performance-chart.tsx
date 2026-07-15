"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatCurrency } from "@/lib/format";
import type {
  PortfolioHistoryPoint,
  SupportedCurrency,
} from "@/modules/portfolio/types";

const chartConfig = {
  value: { label: "Portfolio value", color: "var(--color-primary)" },
} satisfies ChartConfig;

export function PerformanceChart({
  data,
  currency,
}: {
  data: PortfolioHistoryPoint[];
  currency: SupportedCurrency;
}) {
  if (data.length === 0) {
    return (
      <div className="grid h-[260px] place-items-center text-xs text-muted-foreground">
        Portfolio history begins after your first synchronization.
      </div>
    );
  }

  return (
    <ChartContainer
      config={chartConfig}
      className="h-[260px] w-full aspect-auto"
    >
      <AreaChart
        data={data}
        margin={{ left: -8, right: 8, top: 16, bottom: 0 }}
      >
        <defs>
          <linearGradient id="portfolio-fill" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="var(--color-value)"
              stopOpacity={0.32}
            />
            <stop offset="95%" stopColor="var(--color-value)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 4" />
        <XAxis
          dataKey="date"
          axisLine={false}
          tickLine={false}
          tickMargin={10}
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
          cursor={{ stroke: "var(--color-primary)", strokeOpacity: 0.35 }}
          content={
            <ChartTooltipContent
              indicator="line"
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
            fill: "var(--color-primary)",
            stroke: "var(--color-card)",
            strokeWidth: 2,
          }}
        />
      </AreaChart>
    </ChartContainer>
  );
}
