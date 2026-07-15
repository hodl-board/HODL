import "server-only";

import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import {
  createMfaTrustedDeviceToken,
  verifyMfaTrustedDeviceToken,
} from "@/modules/auth/services/mfa-trusted-device-token";

const MFA_TRUSTED_DEVICE_COOKIE_NAME = "hodl-mfa-trusted";
const MFA_TRUSTED_DEVICE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

interface MfaTrustedDeviceIdentity {
  userId: string;
  mfaEnabledAt: Date;
}

export async function isMfaTrustedDevice(
  identity: MfaTrustedDeviceIdentity,
): Promise<boolean> {
  const token = (await cookies()).get(MFA_TRUSTED_DEVICE_COOKIE_NAME)?.value;
  return verifyMfaTrustedDeviceToken(
    token,
    {
      userId: identity.userId,
      mfaEnabledAt: identity.mfaEnabledAt.getTime(),
    },
    getServerEnv().AUTH_SECRET,
  );
}

export async function markMfaTrustedDevice(
  identity: MfaTrustedDeviceIdentity,
): Promise<void> {
  const expiresAt = Date.now() + MFA_TRUSTED_DEVICE_MAX_AGE_SECONDS * 1000;
  const token = createMfaTrustedDeviceToken(
    {
      userId: identity.userId,
      mfaEnabledAt: identity.mfaEnabledAt.getTime(),
      expiresAt,
    },
    getServerEnv().AUTH_SECRET,
  );
  (await cookies()).set(MFA_TRUSTED_DEVICE_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MFA_TRUSTED_DEVICE_MAX_AGE_SECONDS,
  });
}

export async function clearMfaTrustedDevice(): Promise<void> {
  (await cookies()).delete(MFA_TRUSTED_DEVICE_COOKIE_NAME);
}
