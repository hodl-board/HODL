import "server-only";

import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import {
  createMfaSessionToken,
  verifyMfaSessionToken,
} from "@/modules/auth/services/mfa-session-token";

const MFA_COOKIE_NAME = "hodl-mfa";
const MFA_SESSION_MAX_AGE_SECONDS = 12 * 60 * 60;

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
): Promise<void> {
  const expiresAt = Date.now() + MFA_SESSION_MAX_AGE_SECONDS * 1000;
  const token = createMfaSessionToken(
    { ...identity, expiresAt },
    getServerEnv().AUTH_SECRET,
  );
  (await cookies()).set(MFA_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MFA_SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearMfaSessionVerification(): Promise<void> {
  (await cookies()).delete(MFA_COOKIE_NAME);
}
