export const ONLINE_SYNC_INTERVAL_MS = 15 * 60 * 1000;
export const ONLINE_SYNC_SERVER_COOLDOWN_MS = 14 * 60 * 1000;
export const RUNNING_SYNC_STALE_AFTER_MS = 60 * 60 * 1000;

interface OnlineSyncPolicyInput {
  now: number;
  lastRequestedAt: number | null;
  loginPending: boolean;
  pageVisible: boolean;
  browserOnline: boolean;
  requestInFlight: boolean;
}

export function shouldRequestOnlineSync({
  now,
  lastRequestedAt,
  loginPending,
  pageVisible,
  browserOnline,
  requestInFlight,
}: OnlineSyncPolicyInput): boolean {
  if (!pageVisible || !browserOnline || requestInFlight) return false;
  if (loginPending) return true;
  if (lastRequestedAt === null) return true;
  return now - lastRequestedAt >= ONLINE_SYNC_INTERVAL_MS;
}
