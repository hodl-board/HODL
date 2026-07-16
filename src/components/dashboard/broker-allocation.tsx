"use client";

import type {
  AllocationSlice,
  SupportedCurrency,
} from "@/modules/portfolio/types";
import { formatCurrency } from "@/lib/format";
import { useI18n } from "@/i18n/context";

export function BrokerAllocation({
  data,
  currency,
}: {
  data: AllocationSlice[];
  currency: SupportedCurrency;
}) {
  const { t } = useI18n();
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (data.length === 0 || total <= 0) {
    return (
      <p className="py-8 text-center text-xs text-muted-foreground">
        {t("No connected account value yet.")}
      </p>
    );
  }
  return (
    <div className="space-y-5">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        {data.map((item) => (
          <span
            key={item.name}
            style={{
              width: `${(item.value / total) * 100}%`,
              background: item.color,
            }}
          />
        ))}
      </div>
      <div className="grid gap-3">
        {data.map((item) => (
          <div key={item.name} className="flex items-center gap-3">
            <span
              className="size-2 rounded-full"
              style={{ background: item.color }}
            />
            <span className="flex-1 text-xs text-muted-foreground">
              {item.name}
            </span>
            <span className="font-mono text-xs tabular-nums">
              {formatCurrency(item.value, currency)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
