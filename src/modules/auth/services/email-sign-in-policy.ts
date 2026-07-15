export const EMAIL_SIGN_IN_WINDOW_MS = 15 * 60 * 1000;
export const EMAIL_SIGN_IN_COOLDOWN_MS = 60 * 1000;
export const EMAIL_SIGN_IN_EMAIL_LIMIT = 5;
export const EMAIL_SIGN_IN_IP_LIMIT = 20;

interface EmailSignInPolicyInput {
  now: Date;
  emailRequestTimes: Date[];
  ipRequestTimes: Date[];
}

export type EmailSignInPolicyDecision =
  | { allowed: true }
  | {
      allowed: false;
      reason: "cooldown" | "email_limit" | "ip_limit";
      retryAfterSeconds: number;
    };

function retryAfterSeconds(unblockAt: number, now: number): number {
  return Math.max(1, Math.ceil((unblockAt - now) / 1000));
}

export function evaluateEmailSignInPolicy({
  now,
  emailRequestTimes,
  ipRequestTimes,
}: EmailSignInPolicyInput): EmailSignInPolicyDecision {
  const nowMs = now.getTime();
  const windowStart = nowMs - EMAIL_SIGN_IN_WINDOW_MS;
  const recentEmailRequests = emailRequestTimes
    .map((date) => date.getTime())
    .filter((time) => time >= windowStart)
    .sort((a, b) => b - a);
  const recentIpRequests = ipRequestTimes
    .map((date) => date.getTime())
    .filter((time) => time >= windowStart)
    .sort((a, b) => b - a);

  const latestEmailRequest = recentEmailRequests[0];
  if (
    latestEmailRequest !== undefined &&
    nowMs - latestEmailRequest < EMAIL_SIGN_IN_COOLDOWN_MS
  ) {
    return {
      allowed: false,
      reason: "cooldown",
      retryAfterSeconds: retryAfterSeconds(
        latestEmailRequest + EMAIL_SIGN_IN_COOLDOWN_MS,
        nowMs,
      ),
    };
  }

  if (recentEmailRequests.length >= EMAIL_SIGN_IN_EMAIL_LIMIT) {
    const oldestCountedRequest =
      recentEmailRequests[EMAIL_SIGN_IN_EMAIL_LIMIT - 1] ?? nowMs;
    return {
      allowed: false,
      reason: "email_limit",
      retryAfterSeconds: retryAfterSeconds(
        oldestCountedRequest + EMAIL_SIGN_IN_WINDOW_MS,
        nowMs,
      ),
    };
  }

  if (recentIpRequests.length >= EMAIL_SIGN_IN_IP_LIMIT) {
    const oldestCountedRequest =
      recentIpRequests[EMAIL_SIGN_IN_IP_LIMIT - 1] ?? nowMs;
    return {
      allowed: false,
      reason: "ip_limit",
      retryAfterSeconds: retryAfterSeconds(
        oldestCountedRequest + EMAIL_SIGN_IN_WINDOW_MS,
        nowMs,
      ),
    };
  }

  return { allowed: true };
}
