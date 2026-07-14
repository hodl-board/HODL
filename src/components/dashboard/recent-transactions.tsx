import { ArrowDownLeft, ArrowUpRight, Coins, Landmark } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import type { PortfolioTransaction } from "@/modules/portfolio/types";

const typeIcons = {
  Buy: ArrowDownLeft,
  Sell: ArrowUpRight,
  Dividend: Landmark,
  Deposit: ArrowDownLeft,
  "Staking reward": Coins,
};

export function RecentTransactions({
  transactions,
}: {
  transactions: PortfolioTransaction[];
}) {
  return (
    <div className="divide-y divide-border/70">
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
                {transaction.type} · {transaction.symbol}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {transaction.broker} ·{" "}
                {new Intl.DateTimeFormat("en-US", {
                  month: "short",
                  day: "numeric",
                }).format(new Date(transaction.occurredAt))}
              </p>
            </div>
            <p className="font-mono text-xs tabular-nums">
              {formatCurrency(transaction.amount, transaction.currency)}
            </p>
          </div>
        );
      })}
    </div>
  );
}
