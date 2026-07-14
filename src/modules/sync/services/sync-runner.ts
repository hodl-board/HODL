import type { BrokerAdapter } from "@/modules/broker-connections/adapters/broker-adapter";

export interface SyncProgress {
  stage: "accounts" | "holdings" | "transactions" | "balances" | "complete";
  percent: number;
}

export interface SyncResult {
  accounts: number;
  holdings: number;
  transactions: number;
  balances: number;
}

export async function runBrokerSync(
  adapter: BrokerAdapter,
  onProgress: (progress: SyncProgress) => Promise<void> | void = () =>
    undefined,
): Promise<SyncResult> {
  await onProgress({ stage: "accounts", percent: 10 });
  const accounts = await adapter.getAccounts();
  await onProgress({ stage: "holdings", percent: 35 });
  const holdings = await adapter.getHoldings();
  await onProgress({ stage: "transactions", percent: 60 });
  const transactions = await adapter.getTransactions();
  await onProgress({ stage: "balances", percent: 85 });
  const balances = await adapter.getBalances();
  await onProgress({ stage: "complete", percent: 100 });
  return {
    accounts: accounts.length,
    holdings: holdings.length,
    transactions: transactions.length,
    balances: balances.length,
  };
}
