import "server-only";

import { getDb } from "@/lib/db";
import { verifyMfaCode } from "@/modules/auth/services/mfa-service";

type SensitiveActionMfaResult = { ok: true } | { ok: false; message: string };

export async function verifySensitiveActionMfa(
  userId: string,
  value: FormDataEntryValue | null,
): Promise<SensitiveActionMfaResult> {
  const user = await getDb().user.findUnique({
    where: { id: userId },
    select: { mfaEnabledAt: true },
  });
  if (!user?.mfaEnabledAt) return { ok: true };

  const code = typeof value === "string" ? value.trim() : "";
  if (code.length < 6 || code.length > 40) {
    return { ok: false, message: "Enter your current MFA or recovery code." };
  }

  const result = await verifyMfaCode(userId, code);
  if (result.ok) return { ok: true };
  if (result.reason === "locked") {
    return {
      ok: false,
      message: "Too many attempts. Try again after the MFA lock expires.",
    };
  }
  if (result.reason === "replayed") {
    return {
      ok: false,
      message: "That code was already used. Wait for the next code and retry.",
    };
  }
  return { ok: false, message: "The MFA or recovery code is invalid." };
}
