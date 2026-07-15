import { createHmac, timingSafeEqual } from "node:crypto";

interface MfaTrustedDevicePayload {
  userId: string;
  mfaEnabledAt: number;
  expiresAt: number;
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createMfaTrustedDeviceToken(
  value: MfaTrustedDevicePayload,
  secret: string,
): string {
  const payload = Buffer.from(JSON.stringify(value), "utf8").toString(
    "base64url",
  );
  return `${payload}.${signature(payload, secret)}`;
}

export function verifyMfaTrustedDeviceToken(
  token: string | undefined,
  expected: Pick<MfaTrustedDevicePayload, "userId" | "mfaEnabledAt">,
  secret: string,
  now = Date.now(),
): boolean {
  if (!token) return false;
  const [payload, suppliedSignature] = token.split(".");
  if (!payload || !suppliedSignature) return false;

  const expectedSignature = signature(payload, secret);
  const supplied = Buffer.from(suppliedSignature, "utf8");
  const calculated = Buffer.from(expectedSignature, "utf8");
  if (
    supplied.length !== calculated.length ||
    !timingSafeEqual(supplied, calculated)
  ) {
    return false;
  }

  try {
    const value = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as MfaTrustedDevicePayload;
    return (
      value.userId === expected.userId &&
      value.mfaEnabledAt === expected.mfaEnabledAt &&
      Number.isFinite(value.expiresAt) &&
      value.expiresAt > now
    );
  } catch {
    return false;
  }
}
