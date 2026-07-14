import type {
  AccountBalance,
  BrokerAccount,
  BrokerAdapter,
  NormalizedHolding,
  NormalizedTransaction,
} from "./broker-adapter";

export interface SchwabReadClient {
  accounts(): Promise<BrokerAccount[]>;
  positions(): Promise<NormalizedHolding[]>;
  transactions(since?: Date): Promise<NormalizedTransaction[]>;
  balances(): Promise<AccountBalance[]>;
}

export class SchwabAdapter implements BrokerAdapter {
  readonly broker = "Schwab" as const;
  constructor(private readonly client: SchwabReadClient) {}
  getAccounts = () => this.client.accounts();
  getHoldings = () => this.client.positions();
  getTransactions = (since?: Date) => this.client.transactions(since);
  getBalances = () => this.client.balances();
}
