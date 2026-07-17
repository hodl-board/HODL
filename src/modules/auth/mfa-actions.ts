"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { z } from "zod";
import { getDb } from "@/lib/db";
import type {
  MfaSetupActionState,
  MfaVerificationActionState,
} from "@/modules/auth/mfa-action-state";
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";
import {
  requireAuthenticatedSession,
  requireCurrentUserId,
} from "@/modules/auth/services/current-user";
import {
  beginMfaEnrollment,
  confirmMfaEnrollment,
  disableMfaForUser,
  verifyMfaCode,
} from "@/modules/auth/services/mfa-service";
import {
  clearMfaSessionVerification,
  markMfaSessionVerified,
} from "@/modules/auth/services/mfa-session";
import {
  clearMfaTrustedDevice,
  markMfaTrustedDevice,
} from "@/modules/auth/services/mfa-trusted-device";

const codeSchema = z.string().trim().min(6).max(40);

function verificationMessage(result: {
  reason?: "invalid" | "locked" | "not_enabled" | "replayed";
  lockedUntil?: Date;
}): string {
  if (result.reason === "locked") {
    return result.lockedUntil
      ? `Too many attempts. Try again after ${result.lockedUntil.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}.`
      : "Too many attempts. Try again in 15 minutes.";
  }
  if (result.reason === "replayed") {
    return "That code was already used. Wait for the next authenticator code.";
  }
  if (result.reason === "not_enabled") {
    return "MFA setup expired or is not available. Start setup again.";
  }
  return "The verification or recovery code is invalid.";
}

export async function startMfaEnrollmentAction(
  _previousState: MfaSetupActionState,
  _formData: FormData,
): Promise<MfaSetupActionState> {
  void _previousState;
  void _formData;
  try {
    const userId = await requireCurrentUserId();
    const user = await getDb().user.findUnique({
      where: { id: userId },
      select: { email: true, mfaEnabledAt: true },
    });
    if (!user) return { status: "error", message: "User account not found." };
    if (user.mfaEnabledAt) {
      return { status: "error", message: "MFA is already enabled." };
    }
    const enrollment = await beginMfaEnrollment(userId, user.email);
    const qrCodeDataUrl = await QRCode.toDataURL(enrollment.uri, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 280,
      color: { dark: "#101114", light: "#FFFFFFFF" },
    });
    return {
      status: "ready",
      message: "Scan the QR code or import the setup key, then verify a code.",
      qrCodeDataUrl,
      manualKey: enrollment.secret,
      setupUri: enrollment.uri,
    };
  } catch {
    return {
      status: "error",
      message: "MFA setup could not be started. Please try again.",
    };
  }
}

export async function confirmMfaEnrollmentAction(
  previousState: MfaSetupActionState,
  formData: FormData,
): Promise<MfaSetupActionState> {
  const parsed = codeSchema.safeParse(formData.get("code"));
  if (!parsed.success) {
    return {
      ...previousState,
      status: "error",
      message: "Enter the 6-digit code from your authenticator app.",
    };
  }
  try {
    const userId = await requireCurrentUserId();
    const result = await confirmMfaEnrollment(userId, parsed.data);
    if (!result.ok) {
      return {
        ...previousState,
        status: "error",
        message: verificationMessage(result),
      };
    }
    const session = await requireAuthenticatedSession();
    await markMfaSessionVerified(
      {
        userId,
        loginSessionId: session.loginSessionId,
      },
      session.sessionMaxAgeSeconds,
    );
    revalidatePath("/settings");
    return {
      status: "enabled",
      message:
        "MFA is enabled. Save these recovery codes now; they will not be shown again.",
      recoveryCodes: result.recoveryCodes,
    };
  } catch {
    return {
      ...previousState,
      status: "error",
      message: "MFA could not be enabled. Please restart setup.",
    };
  }
}

export async function disableMfaAction(
  _previousState: MfaVerificationActionState,
  formData: FormData,
): Promise<MfaVerificationActionState> {
  const parsed = codeSchema.safeParse(formData.get("code"));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a current MFA or recovery code.",
    };
  }
  try {
    const userId = await requireCurrentUserId();
    const result = await disableMfaForUser(userId, parsed.data);
    if (!result.ok) {
      return { status: "error", message: verificationMessage(result) };
    }
    await clearMfaSessionVerification();
    await clearMfaTrustedDevice();
    revalidatePath("/settings");
    return { status: "success", message: "MFA has been disabled." };
  } catch {
    return { status: "error", message: "MFA could not be disabled." };
  }
}

export async function verifyMfaChallengeAction(
  _previousState: MfaVerificationActionState,
  formData: FormData,
): Promise<MfaVerificationActionState> {
  const parsed = codeSchema.safeParse(formData.get("code"));
  if (!parsed.success) {
    return { status: "error", message: "Enter your MFA or recovery code." };
  }

  let destination = "/dashboard";
  try {
    const session = await requireAuthenticatedSession();
    const result = await verifyMfaCode(session.user.id, parsed.data);
    if (!result.ok) {
      return { status: "error", message: verificationMessage(result) };
    }
    await markMfaSessionVerified(
      {
        userId: session.user.id,
        loginSessionId: session.loginSessionId,
      },
      session.sessionMaxAgeSeconds,
    );
    if (formData.get("trustDevice") === "on") {
      const user = await getDb().user.findUnique({
        where: { id: session.user.id },
        select: { mfaEnabledAt: true },
      });
      if (user?.mfaEnabledAt) {
        await markMfaTrustedDevice({
          userId: session.user.id,
          mfaEnabledAt: user.mfaEnabledAt,
        });
      }
    }
    destination = safeMfaCallback(formData.get("callbackUrl"));
  } catch {
    return {
      status: "error",
      message: "Your session expired. Sign in again.",
    };
  }
  redirect(destination);
}
