export const PASSWORD_SIGN_IN_WINDOW_MS = 15 * 60 * 1000;
export const PASSWORD_SIGN_IN_EMAIL_LIMIT = 8;
export const PASSWORD_SIGN_IN_IP_LIMIT = 30;

interface PasswordSignInPolicyInput {
  now: Date;
  emailFailureTimes: Date[];
  ipFailureTimes: Date[];
}

export type PasswordSignInPolicyDecision =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

function retryAfterSeconds(unblockAt: number, now: number): number {
  return Math.max(1, Math.ceil((unblockAt - now) / 1000));
}

export function evaluatePasswordSignInPolicy({
  now,
  emailFailureTimes,
  ipFailureTimes,
}: PasswordSignInPolicyInput): PasswordSignInPolicyDecision {
  const nowMs = now.getTime();
  const windowStart = nowMs - PASSWORD_SIGN_IN_WINDOW_MS;
  const emailFailures = emailFailureTimes
    .map((value) => value.getTime())
    .filter((value) => value >= windowStart)
    .sort((a, b) => b - a);
  const ipFailures = ipFailureTimes
    .map((value) => value.getTime())
    .filter((value) => value >= windowStart)
    .sort((a, b) => b - a);

  if (emailFailures.length >= PASSWORD_SIGN_IN_EMAIL_LIMIT) {
    const oldest = emailFailures[PASSWORD_SIGN_IN_EMAIL_LIMIT - 1] ?? nowMs;
    return {
      allowed: false,
      retryAfterSeconds: retryAfterSeconds(
        oldest + PASSWORD_SIGN_IN_WINDOW_MS,
        nowMs,
      ),
    };
  }

  if (ipFailures.length >= PASSWORD_SIGN_IN_IP_LIMIT) {
    const oldest = ipFailures[PASSWORD_SIGN_IN_IP_LIMIT - 1] ?? nowMs;
    return {
      allowed: false,
      retryAfterSeconds: retryAfterSeconds(
        oldest + PASSWORD_SIGN_IN_WINDOW_MS,
        nowMs,
      ),
    };
  }

  return { allowed: true };
}
