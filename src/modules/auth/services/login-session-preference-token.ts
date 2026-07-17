import { createHmac, timingSafeEqual } from "node:crypto";

interface LoginSessionPreferencePayload {
  remember: boolean;
  expiresAt: number;
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createLoginSessionPreferenceToken(
  value: LoginSessionPreferencePayload,
  secret: string,
): string {
  const payload = Buffer.from(JSON.stringify(value), "utf8").toString(
    "base64url",
  );
  return `${payload}.${signature(payload, secret)}`;
}

export function readLoginSessionPreferenceToken(
  token: string | undefined,
  secret: string,
  now = Date.now(),
): boolean | null {
  if (!token) return null;
  const [payload, suppliedSignature] = token.split(".");
  if (!payload || !suppliedSignature) return null;

  const supplied = Buffer.from(suppliedSignature, "utf8");
  const expected = Buffer.from(signature(payload, secret), "utf8");
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    return null;
  }

  try {
    const value = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as LoginSessionPreferencePayload;
    return typeof value.remember === "boolean" &&
      Number.isFinite(value.expiresAt) &&
      value.expiresAt > now
      ? value.remember
      : null;
  } catch {
    return null;
  }
}
