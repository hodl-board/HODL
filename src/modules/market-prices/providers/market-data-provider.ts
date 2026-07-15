import type {
  InvestmentAssetType,
  SupportedCurrency,
} from "@/modules/portfolio/types";

export interface MarketQuote {
  symbol: string;
  assetType: InvestmentAssetType;
  price: number;
  dailyChange: number;
  currency: SupportedCurrency;
  capturedAt: Date;
}

export interface MarketDataProvider {
  getQuote(
    symbol: string,
    assetType: InvestmentAssetType,
  ): Promise<MarketQuote>;
  getQuotes(
    requests: Array<{ symbol: string; assetType: InvestmentAssetType }>,
  ): Promise<MarketQuote[]>;
}
