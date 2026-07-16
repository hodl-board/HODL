"use client";

import { Cell, Pie, PieChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatCurrency } from "@/lib/format";
import type {
  AllocationSlice,
  SupportedCurrency,
} from "@/modules/portfolio/types";
import { useI18n } from "@/i18n/context";

export function AllocationChart({
  data,
  total,
  currency,
}: {
  data: AllocationSlice[];
  total: number;
  currency: SupportedCurrency;
}) {
  const { t, locale } = useI18n();
  if (data.length === 0 || total <= 0) {
    return (
      <p className="py-12 text-center text-xs text-muted-foreground">
        {t("Connect and sync an account to see allocation.")}
      </p>
    );
  }

  const config = Object.fromEntries(
    data.map((slice) => [
      slice.name,
      { label: t(slice.name), color: slice.color },
    ]),
  ) satisfies ChartConfig;

  return (
    <div className="grid grid-cols-[140px_1fr] items-center gap-3">
      <ChartContainer
        config={config}
        className="h-[140px] w-[140px] aspect-square"
      >
        <PieChart>
          <ChartTooltip
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(value, name) => (
                  <div className="flex min-w-28 items-center justify-between gap-4">
                    <span className="text-muted-foreground">
                      {t(String(name))}
                    </span>
                    <span className="font-mono">
                      {formatCurrency(Number(value), currency, true)}
                    </span>
                  </div>
                )}
              />
            }
          />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={48}
            outerRadius={66}
            paddingAngle={3}
            strokeWidth={0}
          >
            {data.map((slice) => (
              <Cell key={slice.name} fill={slice.color} />
            ))}
          </Pie>
          <text
            x="50%"
            y="47%"
            textAnchor="middle"
            className="fill-muted-foreground text-[9px]"
          >
            {t("TOTAL")}
          </text>
          <text
            x="50%"
            y="59%"
            textAnchor="middle"
            className="fill-foreground text-[12px] font-semibold"
          >
            {formatCurrency(total, currency, true)}
          </text>
        </PieChart>
      </ChartContainer>
      <div className="space-y-3">
        {data.map((slice) => (
          <div key={slice.name} className="flex items-center gap-2 text-xs">
            <span
              className="size-2 rounded-full"
              style={{ background: slice.color }}
            />
            <span className="flex-1 text-muted-foreground">
              {t(slice.name)}
            </span>
            <span className="font-mono tabular-nums">
              {formatPercentValue(slice.value / total, locale)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatPercentValue(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(value);
}
