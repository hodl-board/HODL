import type { Holding } from "./types";

export function dailyGainAmount(currentValue: number, dailyChangeRate: number) {
  if (
    !Number.isFinite(currentValue) ||
    !Number.isFinite(dailyChangeRate) ||
    dailyChangeRate <= -1
  ) {
    return 0;
  }
  const previousValue = currentValue / (1 + dailyChangeRate);
  return currentValue - previousValue;
}

export function holdingReturnRate(holding: Holding) {
  return holding.averageCost !== null && holding.averageCost > 0
    ? holding.marketPrice / holding.averageCost - 1
    : null;
}
