"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Landmark,
  MoreHorizontal,
} from "lucide-react";
import { formatCurrency, formatQuantity } from "@/lib/format";
import type { PortfolioTransaction } from "@/modules/portfolio/types";
import { useI18n } from "@/i18n/context";

const typeIcons = {
  Buy: ArrowDownLeft,
  Sell: ArrowUpRight,
  Dividend: Landmark,
  Deposit: ArrowDownLeft,
  Withdrawal: ArrowUpRight,
  "Staking reward": Coins,
  Other: MoreHorizontal,
};

export function RecentTransactions({
  transactions,
  emptyMessage = "No synchronized transactions yet.",
}: {
  transactions: PortfolioTransaction[];
  emptyMessage?: string;
}) {
  const { t, locale } = useI18n();
  return (
    <div className="divide-y divide-border/70">
      {transactions.length === 0 && (
        <p className="py-8 text-center text-xs text-muted-foreground">
          {t(emptyMessage)}
        </p>
      )}
      {transactions.map((transaction) => {
        const Icon = typeIcons[transaction.type];
        return (
          <div
            key={transaction.id}
            className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">
                {t(transaction.type)} · {transaction.symbol}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {transaction.broker} ·{" "}
                {new Intl.DateTimeFormat(locale, {
                  month: "short",
                  day: "numeric",
                }).format(new Date(transaction.occurredAt))}
              </p>
            </div>
            <p className="font-mono text-xs tabular-nums">
              {transaction.amount !== 0
                ? formatCurrency(transaction.amount, transaction.currency)
                : transaction.quantity !== null
                  ? `${formatQuantity(transaction.quantity)} ${transaction.symbol}`
                  : "—"}
            </p>
          </div>
        );
      })}
    </div>
  );
}
