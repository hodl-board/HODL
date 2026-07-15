import "server-only";

import type { Currency } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { getDb } from "@/lib/db";
import { FrankfurterCurrencyRateProvider } from "@/modules/currency/services/frankfurter-currency-rate-provider";
import type { SupportedCurrency } from "@/modules/portfolio/types";

export interface LatestCurrencyRates {
  asOf: string;
  source: "live" | "stored" | "fallback";
  usdRates: Record<SupportedCurrency, number>;
}

const FALLBACK_RATES: LatestCurrencyRates = {
  asOf: "fallback",
  source: "fallback",
  usdRates: { USD: 1, USDT: 1, HKD: 7.8, CNY: 7.2 },
};

async function persistRates(rates: {
  asOf: string;
  CNY: number;
  HKD: number;
}): Promise<void> {
  const capturedAt = new Date(`${rates.asOf}T00:00:00.000Z`);
  await getDb().$transaction(
    (["CNY", "HKD"] as const).map((toCurrency) =>
      getDb().currencyRate.upsert({
        where: {
          fromCurrency_toCurrency_provider_capturedAt: {
            fromCurrency: "USD",
            toCurrency,
            provider: "FRANKFURTER",
            capturedAt,
          },
        },
        update: { rate: rates[toCurrency] },
        create: {
          fromCurrency: "USD",
          toCurrency,
          rate: rates[toCurrency],
          provider: "FRANKFURTER",
          capturedAt,
        },
      }),
    ),
  );
}

async function storedRates(): Promise<LatestCurrencyRates | null> {
  const rows = await getDb().currencyRate.findMany({
    where: {
      fromCurrency: "USD",
      toCurrency: { in: ["CNY", "HKD"] },
      provider: "FRANKFURTER",
    },
    orderBy: { capturedAt: "desc" },
  });
  const latest = new Map<Currency, (typeof rows)[number]>();
  for (const row of rows) {
    if (!latest.has(row.toCurrency)) latest.set(row.toCurrency, row);
  }
  const CNY = latest.get("CNY");
  const HKD = latest.get("HKD");
  if (!CNY || !HKD) return null;
  const asOf =
    CNY.capturedAt < HKD.capturedAt ? CNY.capturedAt : HKD.capturedAt;
  return {
    asOf: asOf.toISOString().slice(0, 10),
    source: "stored",
    usdRates: {
      USD: 1,
      USDT: 1,
      CNY: Number(CNY.rate),
      HKD: Number(HKD.rate),
    },
  };
}

const loadFreshRates = unstable_cache(
  async (): Promise<LatestCurrencyRates> => {
    const rates =
      await new FrankfurterCurrencyRateProvider().getLatestUsdRates();
    await persistRates(rates);
    return {
      asOf: rates.asOf,
      source: "live",
      usdRates: { USD: 1, USDT: 1, CNY: rates.CNY, HKD: rates.HKD },
    };
  },
  ["frankfurter-latest-usd-rates-v1"],
  { revalidate: 60 * 60, tags: ["currency-rates"] },
);

export async function getLatestCurrencyRates(): Promise<LatestCurrencyRates> {
  try {
    return await loadFreshRates();
  } catch {
    try {
      return (await storedRates()) ?? FALLBACK_RATES;
    } catch {
      return FALLBACK_RATES;
    }
  }
}
