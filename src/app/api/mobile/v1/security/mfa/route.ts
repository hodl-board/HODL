import QRCode from "qrcode";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import {
  beginMfaEnrollment,
  confirmMfaEnrollment,
  disableMfaForUser,
} from "@/modules/auth/services/mfa-service";

const codeSchema = z.object({ code: z.string().trim().min(6).max(40) });

function verificationMessage(result: {
  reason?: "invalid" | "locked" | "not_enabled" | "replayed";
}) {
  if (result.reason === "locked") return "Too many attempts. Try again later.";
  if (result.reason === "replayed") {
    return "That code was already used. Wait for the next authenticator code.";
  }
  if (result.reason === "not_enabled") {
    return "MFA setup expired. Start setup again.";
  }
  return "The verification or recovery code is invalid.";
}

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function POST(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const user = await getDb().user.findUnique({
    where: { id: identity.userId },
    select: { email: true, mfaEnabledAt: true },
  });
  if (!user) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  if (user.mfaEnabledAt) {
    return mobileJson(
      request,
      { error: "MFA_ALREADY_ENABLED", message: "MFA is already enabled." },
      { status: 409 },
    );
  }
  const enrollment = await beginMfaEnrollment(identity.userId, user.email);
  const qrCodeDataUrl = await QRCode.toDataURL(enrollment.uri, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 280,
    color: { dark: "#101114", light: "#FFFFFFFF" },
  });
  return mobileJson(request, {
    message: "Scan the QR code or import the setup key, then verify a code.",
    qrCodeDataUrl,
    manualKey: enrollment.secret,
    setupUri: enrollment.uri,
  });
}

export async function PATCH(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const parsed = codeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return mobileJson(
      request,
      {
        error: "INVALID_MFA_CODE",
        message: "Enter the 6-digit authenticator code.",
      },
      { status: 400 },
    );
  }
  const result = await confirmMfaEnrollment(identity.userId, parsed.data.code);
  if (!result.ok) {
    return mobileJson(
      request,
      { error: "INVALID_MFA_CODE", message: verificationMessage(result) },
      { status: 400 },
    );
  }
  return mobileJson(request, {
    message: "MFA is enabled. Save these recovery codes now.",
    recoveryCodes: result.recoveryCodes,
  });
}

export async function DELETE(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const parsed = codeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return mobileJson(
      request,
      {
        error: "INVALID_MFA_CODE",
        message: "Enter a current MFA or recovery code.",
      },
      { status: 400 },
    );
  }
  const result = await disableMfaForUser(identity.userId, parsed.data.code);
  if (!result.ok) {
    return mobileJson(
      request,
      { error: "INVALID_MFA_CODE", message: verificationMessage(result) },
      { status: 400 },
    );
  }
  return mobileJson(request, { message: "MFA has been disabled." });
}
