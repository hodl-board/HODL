export type SupportedCurrency = "USD" | "HKD" | "CNY" | "USDT";
export type BrokerName =
  "Binance" | "OKX" | "Coinbase" | "Schwab" | "Firstrade";
export type InvestmentAssetType = "Crypto" | "Stock" | "ETF" | "Cash";

export interface PortfolioHolding {
  id: string;
  symbol: string;
  name: string;
  assetType: InvestmentAssetType;
  quantity: number;
  averageCost: number | null;
  marketPrice: number;
  marketValue: number;
  unrealizedGain: number | null;
  dailyChange: number;
  broker: BrokerName;
  account: string;
  currency: SupportedCurrency;
  lastUpdated: string;
}

export interface PortfolioTransaction {
  id: string;
  symbol: string;
  name: string;
  type:
    | "Buy"
    | "Sell"
    | "Dividend"
    | "Deposit"
    | "Withdrawal"
    | "Staking reward"
    | "Other";
  amount: number;
  quantity: number | null;
  currency: SupportedCurrency;
  broker: BrokerName;
  occurredAt: string;
}

export interface AllocationSlice {
  name: string;
  value: number;
  color: string;
}

export interface PortfolioHistoryPoint {
  /** UTC calendar date in YYYY-MM-DD format. */
  date: string;
  value: number;
}

export interface BrokerConnectionSummary {
  broker: BrokerName;
  connected: boolean;
  status: "Healthy" | "Needs attention" | "Manual" | "Disconnected";
  lastSync: string;
}
