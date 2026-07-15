import type { LatestCurrencyRates } from "@/modules/currency/services/latest-currency-rates";
import type { SupportedCurrency } from "@/modules/portfolio/types";

export function currencyRate(
  from: SupportedCurrency,
  to: SupportedCurrency,
  rates: LatestCurrencyRates,
): number {
  if (from === to) return 1;
  return rates.usdRates[to] / rates.usdRates[from];
}

export function convertCurrencyAmount(
  amount: number,
  from: SupportedCurrency,
  to: SupportedCurrency,
  rates: LatestCurrencyRates,
): number {
  return amount * currencyRate(from, to, rates);
}
