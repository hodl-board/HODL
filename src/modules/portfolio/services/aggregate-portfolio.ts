import type { CurrencyConverter } from "@/modules/currency/services/currency-converter";
import type {
  PortfolioHolding,
  SupportedCurrency,
} from "@/modules/portfolio/types";

export interface AggregatedPortfolio {
  baseCurrency: SupportedCurrency;
  totalValue: number;
  unrealizedGain: number;
  missingCostBasisCount: number;
  byBroker: Record<string, number>;
  byAssetType: Record<string, number>;
}

export async function aggregatePortfolio(
  holdings: PortfolioHolding[],
  baseCurrency: SupportedCurrency,
  converter: CurrencyConverter,
): Promise<AggregatedPortfolio> {
  const converted = await Promise.all(
    holdings.map(async (holding) => ({
      holding,
      marketValue: await converter.convert(
        holding.marketValue,
        holding.currency,
        baseCurrency,
      ),
      unrealizedGain:
        holding.unrealizedGain === null
          ? null
          : await converter.convert(
              holding.unrealizedGain,
              holding.currency,
              baseCurrency,
            ),
    })),
  );

  return converted.reduce<AggregatedPortfolio>(
    (portfolio, item) => {
      portfolio.totalValue += item.marketValue;
      portfolio.unrealizedGain += item.unrealizedGain ?? 0;
      portfolio.missingCostBasisCount += item.unrealizedGain === null ? 1 : 0;
      portfolio.byBroker[item.holding.broker] =
        (portfolio.byBroker[item.holding.broker] ?? 0) + item.marketValue;
      portfolio.byAssetType[item.holding.assetType] =
        (portfolio.byAssetType[item.holding.assetType] ?? 0) + item.marketValue;
      return portfolio;
    },
    {
      baseCurrency,
      totalValue: 0,
      unrealizedGain: 0,
      missingCostBasisCount: 0,
      byBroker: {},
      byAssetType: {},
    },
  );
}
