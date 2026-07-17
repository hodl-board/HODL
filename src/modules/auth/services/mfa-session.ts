import "server-only";

import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import {
  createMfaSessionToken,
  verifyMfaSessionToken,
} from "@/modules/auth/services/mfa-session-token";
import { normalizeSessionMaxAge } from "@/modules/auth/services/session-duration";

const MFA_COOKIE_NAME = "hodl-mfa";

interface MfaSessionIdentity {
  userId: string;
  loginSessionId: string;
}

export async function isMfaSessionVerified(
  identity: MfaSessionIdentity,
): Promise<boolean> {
  const token = (await cookies()).get(MFA_COOKIE_NAME)?.value;
  return verifyMfaSessionToken(token, identity, getServerEnv().AUTH_SECRET);
}

export async function markMfaSessionVerified(
  identity: MfaSessionIdentity,
  sessionMaxAgeSeconds?: number,
): Promise<void> {
  const maxAge = normalizeSessionMaxAge(sessionMaxAgeSeconds);
  const expiresAt = Date.now() + maxAge * 1000;
  const token = createMfaSessionToken(
    { ...identity, expiresAt },
    getServerEnv().AUTH_SECRET,
  );
  (await cookies()).set(MFA_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function clearMfaSessionVerification(): Promise<void> {
  (await cookies()).delete(MFA_COOKIE_NAME);
}
