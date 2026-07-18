"use client";

import { useLiveHoldings } from "@/components/market-prices/okx-live-price-provider";
import { useI18n } from "@/i18n/context";
import { formatCurrency } from "@/lib/format";
import type {
  PortfolioHolding,
  SupportedCurrency,
} from "@/modules/portfolio/types";

export function ConnectionAccountValue({
  broker,
  accountCount,
  holdings,
  currency,
}: {
  broker: string;
  accountCount: number;
  holdings: PortfolioHolding[];
  currency: SupportedCurrency;
}) {
  const { t } = useI18n();
  const liveHoldings = useLiveHoldings(holdings);
  const value = liveHoldings
    .filter((holding) => holding.broker === broker)
    .reduce((sum, holding) => sum + holding.marketValue, 0);

  return (
    <div className="flex items-center justify-between gap-4 border-b border-border/60 px-5 py-3">
      <span className="text-xs text-muted-foreground">
        {t("{count} accounts", { count: accountCount })}
      </span>
      <strong className="font-mono text-sm tabular-nums">
        {formatCurrency(value, currency)}
      </strong>
    </div>
  );
}
