import { describe, expect, it } from "vitest";
import {
  EMAIL_SIGN_IN_COOLDOWN_MS,
  EMAIL_SIGN_IN_EMAIL_LIMIT,
  EMAIL_SIGN_IN_IP_LIMIT,
  evaluateEmailSignInPolicy,
} from "@/modules/auth/services/email-sign-in-policy";

const now = new Date("2026-07-15T08:00:00.000Z");

function secondsAgo(seconds: number): Date {
  return new Date(now.getTime() - seconds * 1000);
}

describe("email sign-in rate limit policy", () => {
  it("allows a first request", () => {
    expect(
      evaluateEmailSignInPolicy({
        now,
        emailRequestTimes: [],
        ipRequestTimes: [],
      }),
    ).toEqual({ allowed: true });
  });

  it("enforces the per-email cooldown", () => {
    const decision = evaluateEmailSignInPolicy({
      now,
      emailRequestTimes: [secondsAgo(10)],
      ipRequestTimes: [],
    });

    expect(decision).toEqual({
      allowed: false,
      reason: "cooldown",
      retryAfterSeconds: (EMAIL_SIGN_IN_COOLDOWN_MS - 10_000) / 1000,
    });
  });

  it("limits repeated requests to one email address", () => {
    const decision = evaluateEmailSignInPolicy({
      now,
      emailRequestTimes: Array.from(
        { length: EMAIL_SIGN_IN_EMAIL_LIMIT },
        (_, index) => secondsAgo(61 + index),
      ),
      ipRequestTimes: [],
    });

    expect(decision.allowed).toBe(false);
    if (!decision.allowed) expect(decision.reason).toBe("email_limit");
  });

  it("limits bursts from a single IP address", () => {
    const decision = evaluateEmailSignInPolicy({
      now,
      emailRequestTimes: [],
      ipRequestTimes: Array.from(
        { length: EMAIL_SIGN_IN_IP_LIMIT },
        (_, index) => secondsAgo(61 + index),
      ),
    });

    expect(decision.allowed).toBe(false);
    if (!decision.allowed) expect(decision.reason).toBe("ip_limit");
  });
});
