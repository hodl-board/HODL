import type { PortfolioHolding } from "@/modules/portfolio/types";

export interface StockLivePrice {
  symbol: string;
  price: number;
  dailyChange: number;
  updatedAt: string;
}

export type StockLivePriceStatus = "connecting" | "live" | "reconnecting";

export function applyStockLivePrices(
  holdings: PortfolioHolding[],
  prices: ReadonlyMap<string, StockLivePrice>,
  usdToBaseRate = 1,
): PortfolioHolding[] {
  return holdings.map((holding) => {
    if (holding.assetType !== "Stock" && holding.assetType !== "ETF") {
      return holding;
    }
    const quote = prices.get(holding.symbol.toUpperCase());
    if (!quote) return holding;

    const marketPrice = quote.price * usdToBaseRate;
    const marketValue = holding.quantity * marketPrice;
    return {
      ...holding,
      marketPrice,
      marketValue,
      unrealizedGain:
        holding.averageCost === null
          ? null
          : holding.quantity * (marketPrice - holding.averageCost),
      dailyChange: quote.dailyChange,
      lastUpdated: quote.updatedAt,
    };
  });
}
