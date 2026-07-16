import "server-only";

import { getDb } from "@/lib/db";
import { convertCurrencyAmount } from "@/modules/currency/services/currency-rates";
import { getLatestCurrencyRates } from "@/modules/currency/services/latest-currency-rates";

const SNAPSHOT_BUCKET_MS = 15 * 60 * 1000;

function bucketTime(now: Date): Date {
  return new Date(
    Math.floor(now.getTime() / SNAPSHOT_BUCKET_MS) * SNAPSHOT_BUCKET_MS,
  );
}

/**
 * Captures every active account at one shared timestamp. A shared timestamp is
 * what lets portfolio history distinguish a complete portfolio from a partial
 * broker synchronization.
 */
export async function captureCurrentPortfolioSnapshots(
  userId: string,
  now = new Date(),
): Promise<void> {
  const db = getDb();
  const [user, accounts, rates] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { baseCurrency: true },
    }),
    db.investmentAccount.findMany({
      where: { userId, isActive: true },
      select: {
        id: true,
        holdings: {
          select: {
            quantity: true,
            averageCost: true,
            marketValue: true,
            unrealizedGain: true,
            currency: true,
          },
        },
      },
    }),
    getLatestCurrencyRates(),
  ]);
  if (accounts.length === 0) return;

  const currency = user?.baseCurrency ?? "USD";
  const capturedAt = bucketTime(now);
  const convert = (amount: number, from: typeof currency) =>
    convertCurrencyAmount(amount, from, currency, rates);

  await db.$transaction(
    accounts.map((account) => {
      const included = account.holdings.filter((holding) => {
        const value = Number(holding.marketValue);
        return Number.isFinite(value) && value >= 0;
      });
      const totalValue = included.reduce(
        (total, holding) =>
          total + convert(Number(holding.marketValue), holding.currency),
        0,
      );
      const costBasis = included.reduce((total, holding) => {
        if (holding.averageCost === null) return total;
        return (
          total +
          convert(
            Number(holding.quantity) * Number(holding.averageCost),
            holding.currency,
          )
        );
      }, 0);
      const unrealizedGain = included.reduce(
        (total, holding) =>
          total +
          convert(Number(holding.unrealizedGain ?? 0), holding.currency),
        0,
      );
      const key = {
        userId,
        accountId: account.id,
        currency,
        capturedAt,
      };

      return db.portfolioSnapshot.upsert({
        where: { userId_accountId_currency_capturedAt: key },
        update: { totalValue, costBasis, unrealizedGain },
        create: {
          ...key,
          totalValue,
          costBasis,
          unrealizedGain,
        },
      });
    }),
  );
}
