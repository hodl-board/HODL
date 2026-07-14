import type {
  AccountBalance,
  BrokerAccount,
  BrokerAdapter,
  NormalizedHolding,
  NormalizedTransaction,
} from "./broker-adapter";

export interface FirstradeManualSource {
  account: BrokerAccount;
  holdings: NormalizedHolding[];
  transactions: NormalizedTransaction[];
  balances: AccountBalance[];
}

export class FirstradeAdapter implements BrokerAdapter {
  readonly broker = "Firstrade" as const;
  constructor(private readonly source: FirstradeManualSource) {}
  async getAccounts() {
    return [this.source.account];
  }
  async getHoldings() {
    return this.source.holdings;
  }
  async getTransactions() {
    return this.source.transactions;
  }
  async getBalances() {
    return this.source.balances;
  }
}
