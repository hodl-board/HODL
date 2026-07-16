export interface CostTransaction {
  type: "BUY" | "SELL";
  quantity: number;
  unitPrice: number;
  fee?: number;
}

export interface PositionPerformance {
  quantity: number;
  averageCost: number | null;
  costBasis: number;
  realizedGain: number;
}

function assertTransaction(transaction: CostTransaction): void {
  if (
    transaction.quantity <= 0 ||
    transaction.unitPrice < 0 ||
    (transaction.fee ?? 0) < 0
  ) {
    throw new Error(
      "Quantity must be positive and price and fees cannot be negative",
    );
  }
}

export function calculateAverageCost(
  transactions: CostTransaction[],
): PositionPerformance {
  return transactions.reduce<PositionPerformance>(
    (position, transaction) => {
      assertTransaction(transaction);
      const fee = transaction.fee ?? 0;

      if (transaction.type === "BUY") {
        const nextCostBasis =
          position.costBasis +
          transaction.quantity * transaction.unitPrice +
          fee;
        const nextQuantity = position.quantity + transaction.quantity;
        return {
          quantity: nextQuantity,
          costBasis: nextCostBasis,
          averageCost: nextCostBasis / nextQuantity,
          realizedGain: position.realizedGain,
        };
      }

      if (transaction.quantity > position.quantity) {
        throw new Error("Sell quantity exceeds the current position");
      }

      const averageCost = position.averageCost ?? 0;
      const nextQuantity = position.quantity - transaction.quantity;
      const realizedGain =
        position.realizedGain +
        transaction.quantity * (transaction.unitPrice - averageCost) -
        fee;
      const nextCostBasis = Math.max(
        0,
        position.costBasis - transaction.quantity * averageCost,
      );

      return {
        quantity: nextQuantity,
        averageCost: nextQuantity === 0 ? null : averageCost,
        costBasis: nextQuantity === 0 ? 0 : nextCostBasis,
        realizedGain,
      };
    },
    { quantity: 0, averageCost: null, costBasis: 0, realizedGain: 0 },
  );
}

export function calculateUnrealizedGain(
  quantity: number,
  averageCost: number | null,
  marketPrice: number,
): number | null {
  return averageCost === null ? null : quantity * (marketPrice - averageCost);
}

export function calculateDailyChange(
  currentValue: number,
  previousValue: number,
): number {
  return currentValue - previousValue;
}

export function calculateDailyGainAmount(
  currentValue: number,
  dailyChangeRate: number,
): number {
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

export function calculateTotalReturn(
  currentValue: number,
  netContributions: number,
): number | null {
  if (netContributions === 0) return null;
  return (currentValue - netContributions) / Math.abs(netContributions);
}

export function calculateAllocation(
  values: Record<string, number>,
): Record<string, number> {
  const total = Object.values(values).reduce((sum, value) => sum + value, 0);
  if (total === 0)
    return Object.fromEntries(Object.keys(values).map((key) => [key, 0]));
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, value / total]),
  );
}
