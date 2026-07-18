export type Currency = "USD" | "HKD" | "CNY" | "USDT";

export interface TokenPair {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface User {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  baseCurrency: Currency;
  hideSmallBalances: boolean;
  hasPassword: boolean;
  mfaEnabled: boolean;
}

export interface Holding {
  id: string;
  symbol: string;
  name: string;
  assetType: string;
  quantity: number;
  averageCost: number | null;
  marketPrice: number;
  marketValue: number;
  unrealizedGain: number | null;
  dailyChange: number;
  broker: string;
  account: string;
  currency: Currency;
  lastUpdated: string;
}

export interface Transaction {
  id: string;
  symbol: string;
  name: string;
  type: string;
  amount: number;
  quantity: number | null;
  currency: Currency;
  broker: string;
  occurredAt: string;
}

export interface Account {
  id: string;
  name: string;
  broker: string;
  type: string;
  value: number;
  currency: Currency;
}

export interface Allocation {
  name: string;
  value: number;
  color: string;
}

export interface Portfolio {
  baseCurrency: Currency;
  summary: {
    totalValue: number;
    dailyGain: number;
    dailyRate: number;
    unrealizedGain: number;
    unrealizedRate: number;
  };
  history: Array<{ date: string; value: number }>;
  holdings: Holding[];
  assetAllocation: Allocation[];
  brokerAllocation: Allocation[];
  connections: Array<{
    broker: string;
    connected: boolean;
    status: string;
    lastSync: string;
  }>;
  lastSyncAt: string | null;
  lastSyncLabel: string;
  marketPricesLive: boolean;
  marketUpdatedAt: string;
}

export interface ApiConnection {
  id: string;
  status: string;
  connected: boolean;
  credentialsSaved: boolean;
  lastSync: string;
  lastError: string | null;
  readOnly: boolean;
  ipRestricted: boolean;
}

export type BinanceConnection = ApiConnection;

export interface SchwabConnection {
  authorized: boolean;
  status: string;
  lastError: string | null;
  tokenExpiresAt: string;
  csvImported: boolean;
  csvPositionsImported: boolean;
  csvTransactionsImported: boolean;
  csvAccountCount: number;
  csvLastSync: string;
  csvLastFileName: string | null;
  csvRows: number;
  csvTransactionsLastSync: string;
  csvTransactionsLastFileName: string | null;
  csvTransactionRows: number;
}

export interface FirstradeConnection {
  connected: boolean;
  accountCount: number;
  lastSync: string;
  lastFileName: string | null;
  importedRows: number;
  lastError: string | null;
}

export interface CsvImportResult {
  status: "preview" | "success";
  message: string;
  confirmationToken?: string;
  previewLines?: string[];
}

export type IntelligenceTone = "positive" | "negative" | "neutral";

export interface IntelligenceItem {
  id: string;
  type: "stock" | "crypto";
  tone: IntelligenceTone;
  symbol: string;
  name: string;
  title: string;
  summary: string;
  source: string;
  sourceUrl: string;
  age: string;
  category: string;
  relevance: number;
  sources: number;
  impact: string;
  reason: string;
  tags: string[];
  publishedAt: string;
  sentimentScore: number;
}

export interface IntelligenceWatchAsset {
  symbol: string;
  name: string;
  score: number;
  change: number;
  tone: IntelligenceTone;
}

export interface MarketIntelligenceSnapshot {
  source: "marketaux" | "unavailable";
  sourceLabel: string;
  updatedAt: string;
  marketScore: number;
  marketLabel: string;
  summary: string;
  totalReports: number;
  attentionCount: number;
  portfolioLinks: number;
  items: IntelligenceItem[];
  watchlist: IntelligenceWatchAsset[];
}
