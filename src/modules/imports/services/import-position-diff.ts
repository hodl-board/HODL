import type { AssetType } from "@prisma/client";

export interface ComparablePosition {
  symbol: string;
  assetType: AssetType;
  quantity: number;
  averageCost: number | null;
}

export interface PositionChange {
  symbol: string;
  previousQuantity: number;
  nextQuantity: number;
  previousAverageCost: number | null;
  nextAverageCost: number | null;
}

export interface PositionDiff {
  added: ComparablePosition[];
  removed: ComparablePosition[];
  changed: PositionChange[];
  unchanged: number;
}

const EPSILON = 1e-8;

function positionKey(position: ComparablePosition): string {
  return `${position.symbol.toUpperCase()}:${position.assetType}`;
}

function different(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return a !== b;
  return Math.abs(a - b) > EPSILON;
}

export function diffPositions(
  current: ComparablePosition[],
  next: ComparablePosition[],
): PositionDiff {
  const currentByKey = new Map(
    current.map((position) => [positionKey(position), position]),
  );
  const nextByKey = new Map(
    next.map((position) => [positionKey(position), position]),
  );
  const added: ComparablePosition[] = [];
  const removed: ComparablePosition[] = [];
  const changed: PositionChange[] = [];
  let unchanged = 0;

  for (const [key, nextPosition] of nextByKey) {
    const currentPosition = currentByKey.get(key);
    if (!currentPosition) {
      added.push(nextPosition);
      continue;
    }
    if (
      different(currentPosition.quantity, nextPosition.quantity) ||
      different(currentPosition.averageCost, nextPosition.averageCost)
    ) {
      changed.push({
        symbol: nextPosition.symbol,
        previousQuantity: currentPosition.quantity,
        nextQuantity: nextPosition.quantity,
        previousAverageCost: currentPosition.averageCost,
        nextAverageCost: nextPosition.averageCost,
      });
    } else {
      unchanged += 1;
    }
  }
  for (const [key, currentPosition] of currentByKey) {
    if (!nextByKey.has(key)) removed.push(currentPosition);
  }

  return {
    added: added.toSorted((a, b) => a.symbol.localeCompare(b.symbol)),
    removed: removed.toSorted((a, b) => a.symbol.localeCompare(b.symbol)),
    changed: changed.toSorted((a, b) => a.symbol.localeCompare(b.symbol)),
    unchanged,
  };
}

export function summarizePositionDiff(diff: PositionDiff): string[] {
  const lines = [
    `${diff.added.length} added · ${diff.changed.length} changed · ${diff.removed.length} closed/removed · ${diff.unchanged} unchanged`,
  ];
  if (diff.added.length > 0) {
    lines.push(
      `Add: ${diff.added.map((item) => `${item.symbol} (${item.quantity})`).join(", ")}`,
    );
  }
  if (diff.changed.length > 0) {
    lines.push(
      `Change: ${diff.changed.map((item) => `${item.symbol} ${item.previousQuantity} → ${item.nextQuantity}`).join(", ")}`,
    );
  }
  if (diff.removed.length > 0) {
    lines.push(
      `Close/remove: ${diff.removed.map((item) => `${item.symbol} (${item.quantity})`).join(", ")}`,
    );
  }
  return lines;
}
