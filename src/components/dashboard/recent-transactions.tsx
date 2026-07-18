"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Landmark,
  MoreHorizontal,
} from "lucide-react";
import { formatCurrency, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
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

const incomingTypes = new Set<PortfolioTransaction["type"]>([
  "Buy",
  "Deposit",
  "Dividend",
  "Staking reward",
]);
const outgoingTypes = new Set<PortfolioTransaction["type"]>([
  "Sell",
  "Withdrawal",
]);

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
        const incoming = incomingTypes.has(transaction.type);
        const outgoing = outgoingTypes.has(transaction.type);
        const isAssetTransfer =
          (transaction.type === "Deposit" ||
            transaction.type === "Withdrawal") &&
          transaction.quantity !== null &&
          transaction.symbol !== transaction.currency;
        const transferSign = transaction.type === "Deposit" ? "+" : "−";
        return (
          <div
            key={transaction.id}
            className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
          >
            <span
              className={cn(
                "grid size-8 place-items-center rounded-lg border",
                incoming &&
                  "border-emerald-500/15 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                outgoing &&
                  "border-rose-500/15 bg-rose-500/10 text-rose-600 dark:text-rose-400",
                !incoming &&
                  !outgoing &&
                  "border-border/60 bg-muted text-muted-foreground",
              )}
              aria-hidden="true"
            >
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
            <div className="text-right font-mono tabular-nums">
              <p className="text-xs">
                {isAssetTransfer
                  ? `${transferSign}${formatQuantity(transaction.quantity ?? 0)} ${transaction.symbol}`
                  : transaction.amount !== 0
                    ? formatCurrency(transaction.amount, transaction.currency)
                    : transaction.quantity !== null
                      ? `${formatQuantity(transaction.quantity)} ${transaction.symbol}`
                      : "—"}
              </p>
              {isAssetTransfer && transaction.amount !== 0 && (
                <p className="text-[10px] text-muted-foreground">
                  ≈ {formatCurrency(transaction.amount, transaction.currency)}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
