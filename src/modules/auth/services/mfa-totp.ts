import { createHash, randomBytes } from "node:crypto";
import * as OTPAuth from "otpauth";

export const MFA_PERIOD_SECONDS = 30;
export const MFA_DIGITS = 6;
const MFA_ISSUER = "HODL";
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function totp(secret: string, label = "HODL user"): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: MFA_ISSUER,
    label,
    algorithm: "SHA1",
    digits: MFA_DIGITS,
    period: MFA_PERIOD_SECONDS,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
}

export function createMfaEnrollment(label: string): {
  secret: string;
  uri: string;
} {
  const secret = new OTPAuth.Secret({ size: 20 }).base32;
  return { secret, uri: totp(secret, label).toString() };
}

export function validateMfaTotp(
  secret: string,
  token: string,
  timestamp = Date.now(),
): number | null {
  const normalized = token.replace(/\s/g, "");
  if (!/^\d{6}$/.test(normalized)) return null;
  const delta = totp(secret).validate({
    token: normalized,
    timestamp,
    window: 1,
  });
  if (delta === null) return null;
  return Math.floor(timestamp / 1000 / MFA_PERIOD_SECONDS) + delta;
}

export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256")
    .update(normalizeRecoveryCode(code), "utf8")
    .digest("base64url");
}

export function createRecoveryCodes(count = 10): Array<{
  code: string;
  hash: string;
}> {
  return Array.from({ length: count }, () => {
    const bytes = randomBytes(20);
    const raw = [...bytes]
      .map((byte) => RECOVERY_ALPHABET[byte % RECOVERY_ALPHABET.length])
      .join("");
    const code = raw.match(/.{1,5}/g)?.join("-") ?? raw;
    return { code, hash: hashRecoveryCode(code) };
  });
}
