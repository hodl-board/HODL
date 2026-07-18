import { SentimentDashboard } from "@/components/sentiment/sentiment-dashboard";
import { getPortfolioData } from "@/modules/portfolio/data/portfolio-dal";
import { getMarketIntelligence } from "@/modules/sentiment/services/market-intelligence";

export default async function SentimentPage() {
  const portfolio = await getPortfolioData();
  const snapshot = await getMarketIntelligence(
    portfolio.holdings.map((holding) => ({
      symbol: holding.symbol,
      assetType: holding.assetType,
    })),
  );

  return <SentimentDashboard snapshot={snapshot} />;
}
