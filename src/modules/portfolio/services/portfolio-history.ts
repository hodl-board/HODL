import type { PortfolioHistoryPoint } from "@/modules/portfolio/types";

export interface PortfolioSnapshotValue {
  accountId: string | null;
  capturedAt: Date;
  value: number;
}

function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Builds a consolidated history from account-level snapshots.
 *
 * Accounts rarely synchronize at exactly the same time. Carrying the last
 * known value for every account forward prevents an account that did not sync
 * on a given day from disappearing from the portfolio total.
 */
export function buildConsolidatedPortfolioHistory(
  snapshots: PortfolioSnapshotValue[],
  currentValue: number,
  now = new Date(),
): PortfolioHistoryPoint[] {
  const ordered = snapshots
    .filter(
      (snapshot) =>
        Number.isFinite(snapshot.value) && snapshot.capturedAt <= now,
    )
    .toSorted(
      (left, right) => left.capturedAt.getTime() - right.capturedAt.getTime(),
    );
  const accountSnapshots = ordered.filter(
    (snapshot): snapshot is PortfolioSnapshotValue & { accountId: string } =>
      snapshot.accountId !== null,
  );

  // Older installations may contain portfolio-level snapshots. They are only
  // used when no account-level history exists so the two models are never
  // double-counted.
  if (accountSnapshots.length === 0) {
    const byDate = new Map<string, number>();
    for (const snapshot of ordered) {
      byDate.set(utcDateKey(snapshot.capturedAt), snapshot.value);
    }
    byDate.set(utcDateKey(now), Math.max(0, currentValue));
    return [...byDate.entries()].map(([date, value]) => ({ date, value }));
  }

  const updatesByDate = new Map<string, Map<string, number>>();
  for (const snapshot of accountSnapshots) {
    const date = utcDateKey(snapshot.capturedAt);
    const updates = updatesByDate.get(date) ?? new Map<string, number>();
    updates.set(snapshot.accountId, snapshot.value);
    updatesByDate.set(date, updates);
  }

  const latestAccountValues = new Map<string, number>();
  const history: PortfolioHistoryPoint[] = [];
  for (const [date, updates] of updatesByDate) {
    for (const [accountId, value] of updates) {
      latestAccountValues.set(accountId, value);
    }
    history.push({
      date,
      value: [...latestAccountValues.values()].reduce(
        (total, value) => total + value,
        0,
      ),
    });
  }

  const today = utcDateKey(now);
  const currentPoint = { date: today, value: Math.max(0, currentValue) };
  if (history.at(-1)?.date === today)
    history[history.length - 1] = currentPoint;
  else history.push(currentPoint);
  return history;
}
