import { describe, expect, it } from "vitest";
import {
  createMfaSessionToken,
  verifyMfaSessionToken,
} from "./mfa-session-token";

const secret = "a".repeat(32);
const payload = {
  userId: "user-1",
  loginSessionId: "session-1",
  expiresAt: 2_000,
};

describe("MFA session token", () => {
  it("binds verification to the user and login session", () => {
    const token = createMfaSessionToken(payload, secret);
    expect(
      verifyMfaSessionToken(
        token,
        { userId: "user-1", loginSessionId: "session-1" },
        secret,
        1_000,
      ),
    ).toBe(true);
    expect(
      verifyMfaSessionToken(
        token,
        { userId: "user-1", loginSessionId: "session-2" },
        secret,
        1_000,
      ),
    ).toBe(false);
  });

  it("rejects expired and tampered tokens", () => {
    const token = createMfaSessionToken(payload, secret);
    expect(
      verifyMfaSessionToken(
        token,
        { userId: "user-1", loginSessionId: "session-1" },
        secret,
        2_001,
      ),
    ).toBe(false);
    expect(
      verifyMfaSessionToken(
        `${token}x`,
        { userId: "user-1", loginSessionId: "session-1" },
        secret,
        1_000,
      ),
    ).toBe(false);
  });
});
