import type { SupportedCurrency } from "@/modules/portfolio/types";

export interface CurrencyRateProvider {
  getRate(
    from: SupportedCurrency,
    to: SupportedCurrency,
    at?: Date,
  ): Promise<number>;
}

export class CurrencyConverter {
  constructor(private readonly provider: CurrencyRateProvider) {}

  async convert(
    amount: number,
    from: SupportedCurrency,
    to: SupportedCurrency,
    at?: Date,
  ): Promise<number> {
    if (from === to) return amount;
    const rate = await this.provider.getRate(from, to, at);
    if (!Number.isFinite(rate) || rate <= 0)
      throw new Error("Currency provider returned an invalid rate");
    return amount * rate;
  }
}

export class MockCurrencyRateProvider implements CurrencyRateProvider {
  private readonly usdRates: Record<SupportedCurrency, number> = {
    USD: 1,
    USDT: 1,
    HKD: 7.8,
    CNY: 7.2,
  };

  async getRate(
    from: SupportedCurrency,
    to: SupportedCurrency,
  ): Promise<number> {
    return this.usdRates[to] / this.usdRates[from];
  }
}
