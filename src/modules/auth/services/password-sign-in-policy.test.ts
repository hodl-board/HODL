import { describe, expect, it } from "vitest";
import {
  evaluatePasswordSignInPolicy,
  PASSWORD_SIGN_IN_EMAIL_LIMIT,
  PASSWORD_SIGN_IN_IP_LIMIT,
} from "./password-sign-in-policy";

const now = new Date("2026-07-17T08:00:00.000Z");
const failures = (count: number) =>
  Array.from(
    { length: count },
    (_, index) => new Date(now.getTime() - (index + 1) * 1_000),
  );

describe("password sign-in rate limit policy", () => {
  it("allows an initial attempt", () => {
    expect(
      evaluatePasswordSignInPolicy({
        now,
        emailFailureTimes: [],
        ipFailureTimes: [],
      }),
    ).toEqual({ allowed: true });
  });

  it("limits repeated failures for one email or IP address", () => {
    expect(
      evaluatePasswordSignInPolicy({
        now,
        emailFailureTimes: failures(PASSWORD_SIGN_IN_EMAIL_LIMIT),
        ipFailureTimes: [],
      }).allowed,
    ).toBe(false);
    expect(
      evaluatePasswordSignInPolicy({
        now,
        emailFailureTimes: [],
        ipFailureTimes: failures(PASSWORD_SIGN_IN_IP_LIMIT),
      }).allowed,
    ).toBe(false);
  });
});
