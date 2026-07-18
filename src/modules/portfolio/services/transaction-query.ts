import type {
  BrokerName,
  PortfolioTransaction,
} from "@/modules/portfolio/types";

export const TRANSACTION_PAGE_SIZE = 20;

export type TransactionBrokerFilter = BrokerName | "all";
export type TransactionTypeFilter = PortfolioTransaction["type"] | "all";
export type TransactionSort =
  "date-desc" | "date-asc" | "amount-desc" | "amount-asc";

const BROKERS = new Set<BrokerName>([
  "Binance",
  "OKX",
  "Coinbase",
  "Schwab",
  "Firstrade",
]);

const TRANSACTION_TYPES = new Set<PortfolioTransaction["type"]>([
  "Buy",
  "Sell",
  "Dividend",
  "Deposit",
  "Withdrawal",
  "Staking reward",
  "Other",
]);

export function parseTransactionPage(value: unknown): number {
  if (typeof value !== "string") return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function parseTransactionSearch(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

export function parseTransactionBroker(
  value: unknown,
): TransactionBrokerFilter {
  return typeof value === "string" && BROKERS.has(value as BrokerName)
    ? (value as BrokerName)
    : "all";
}

export function parseTransactionType(value: unknown): TransactionTypeFilter {
  return typeof value === "string" &&
    TRANSACTION_TYPES.has(value as PortfolioTransaction["type"])
    ? (value as PortfolioTransaction["type"])
    : "all";
}

export function parseTransactionSort(value: unknown): TransactionSort {
  return value === "date-asc" ||
    value === "amount-desc" ||
    value === "amount-asc"
    ? value
    : "date-desc";
}
