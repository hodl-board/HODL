import * as OTPAuth from "otpauth";
import { describe, expect, it } from "vitest";
import {
  createMfaEnrollment,
  createRecoveryCodes,
  hashRecoveryCode,
  normalizeRecoveryCode,
  validateMfaTotp,
} from "./mfa-totp";

describe("MFA TOTP", () => {
  it("creates an authenticator-compatible enrollment URI", () => {
    const enrollment = createMfaEnrollment("person@example.com");
    const parsed = OTPAuth.URI.parse(enrollment.uri);

    expect(parsed).toBeInstanceOf(OTPAuth.TOTP);
    expect(parsed.issuer).toBe("HODL");
    expect(parsed.label).toBe("person@example.com");
    expect(parsed.secret.base32).toBe(enrollment.secret);
  });

  it("accepts the current step and only one adjacent step", () => {
    const { secret } = createMfaEnrollment("person@example.com");
    const generator = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(secret),
      algorithm: "SHA1",
      digits: 6,
      period: 30,
    });
    const now = 1_784_073_600_000;

    expect(
      validateMfaTotp(secret, generator.generate({ timestamp: now }), now),
    ).toBe(Math.floor(now / 1000 / 30));
    expect(
      validateMfaTotp(
        secret,
        generator.generate({ timestamp: now - 30_000 }),
        now,
      ),
    ).toBe(Math.floor(now / 1000 / 30) - 1);
    expect(
      validateMfaTotp(
        secret,
        generator.generate({ timestamp: now - 60_000 }),
        now,
      ),
    ).toBeNull();
  });

  it("generates unique recovery codes and hashes normalized input", () => {
    const codes = createRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes.map((entry) => entry.code)).size).toBe(10);
    expect(normalizeRecoveryCode(codes[0]!.code.toLowerCase())).toHaveLength(
      20,
    );
    expect(hashRecoveryCode(codes[0]!.code.toLowerCase())).toBe(codes[0]!.hash);
  });
});
