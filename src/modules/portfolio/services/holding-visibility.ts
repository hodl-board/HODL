export function isHoldingVisible(
  marketValue: number,
  hideSmallBalances: boolean,
): boolean {
  if (!Number.isFinite(marketValue) || marketValue < 0) return false;
  return !hideSmallBalances || marketValue >= 1;
}
