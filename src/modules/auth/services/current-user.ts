import "server-only";

import { cache } from "react";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { isMfaSessionVerified } from "@/modules/auth/services/mfa-session";
import { isMfaTrustedDevice } from "@/modules/auth/services/mfa-trusted-device";

export const requireAuthenticatedSession = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session;
});

export async function isMfaRequiredForSession(identity: {
  userId: string;
  loginSessionId: string;
}): Promise<boolean> {
  const user = await getDb().user.findUnique({
    where: { id: identity.userId },
    select: { mfaEnabledAt: true },
  });
  if (!user?.mfaEnabledAt) return false;
  if (await isMfaSessionVerified(identity)) return false;
  return !(await isMfaTrustedDevice({
    userId: identity.userId,
    mfaEnabledAt: user.mfaEnabledAt,
  }));
}

export const requireCurrentUserId = cache(async (): Promise<string> => {
  const session = await requireAuthenticatedSession();
  const identity = {
    userId: session.user.id,
    loginSessionId: session.loginSessionId,
  };
  if (await isMfaRequiredForSession(identity)) throw new Error("MFA_REQUIRED");
  return identity.userId;
});

export const isMfaEnabledForCurrentUser = cache(async (): Promise<boolean> => {
  const userId = await requireCurrentUserId();
  const user = await getDb().user.findUnique({
    where: { id: userId },
    select: { mfaEnabledAt: true },
  });
  return Boolean(user?.mfaEnabledAt);
});
