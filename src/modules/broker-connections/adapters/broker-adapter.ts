import type {
  BrokerName,
  InvestmentAssetType,
  SupportedCurrency,
} from "@/modules/portfolio/types";

export interface BrokerAccount {
  externalId: string;
  name: string;
  type: string;
  currency: SupportedCurrency;
  broker: BrokerName;
}

export interface NormalizedHolding {
  externalAccountId: string;
  symbol: string;
  name: string;
  assetType: InvestmentAssetType;
  quantity: number;
  averageCost: number | null;
  marketPrice: number;
  dailyChange: number;
  currency: SupportedCurrency;
}

export interface NormalizedTransaction {
  externalId: string;
  externalAccountId: string;
  symbol?: string;
  type:
    | "BUY"
    | "SELL"
    | "DEPOSIT"
    | "WITHDRAWAL"
    | "DIVIDEND"
    | "INTEREST"
    | "FEE"
    | "TRANSFER"
    | "STAKING_REWARD";
  quantity?: number;
  unitPrice?: number;
  amount: number;
  fee: number;
  currency: SupportedCurrency;
  occurredAt: Date;
  description?: string;
}

export interface AccountBalance {
  externalAccountId: string;
  available: number;
  total: number;
  currency: SupportedCurrency;
}

export interface BrokerAdapter {
  readonly broker: BrokerName;
  getAccounts(): Promise<BrokerAccount[]>;
  getHoldings(): Promise<NormalizedHolding[]>;
  getTransactions(since?: Date): Promise<NormalizedTransaction[]>;
  getBalances(): Promise<AccountBalance[]>;
}
