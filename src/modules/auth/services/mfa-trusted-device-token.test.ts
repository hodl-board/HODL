import { describe, expect, it } from "vitest";
import {
  createMfaTrustedDeviceToken,
  verifyMfaTrustedDeviceToken,
} from "./mfa-trusted-device-token";

const secret = "a".repeat(32);
const payload = {
  userId: "user-1",
  mfaEnabledAt: 500,
  expiresAt: 2_000,
};

describe("MFA trusted device token", () => {
  it("binds trust to the user and current MFA enrollment", () => {
    const token = createMfaTrustedDeviceToken(payload, secret);
    expect(
      verifyMfaTrustedDeviceToken(
        token,
        { userId: "user-1", mfaEnabledAt: 500 },
        secret,
        1_000,
      ),
    ).toBe(true);
    expect(
      verifyMfaTrustedDeviceToken(
        token,
        { userId: "user-2", mfaEnabledAt: 500 },
        secret,
        1_000,
      ),
    ).toBe(false);
    expect(
      verifyMfaTrustedDeviceToken(
        token,
        { userId: "user-1", mfaEnabledAt: 501 },
        secret,
        1_000,
      ),
    ).toBe(false);
  });

  it("rejects expired and tampered tokens", () => {
    const token = createMfaTrustedDeviceToken(payload, secret);
    expect(
      verifyMfaTrustedDeviceToken(
        token,
        { userId: "user-1", mfaEnabledAt: 500 },
        secret,
        2_001,
      ),
    ).toBe(false);
    expect(
      verifyMfaTrustedDeviceToken(
        `${token}x`,
        { userId: "user-1", mfaEnabledAt: 500 },
        secret,
        1_000,
      ),
    ).toBe(false);
  });
});
