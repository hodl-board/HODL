"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import type { EmailSignInActionState } from "@/modules/auth/email-sign-in-action-state";
import { isEmailSignInConfigured } from "@/modules/auth/services/email-sign-in-config";
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";
import { clearMfaSessionVerification } from "@/modules/auth/services/mfa-session";
import { isGoogleOAuthConfigured } from "@/modules/auth/services/google-oauth";
import { isDemoAccountEnabled } from "@/modules/auth/services/demo-account";

const emailSchema = z.string().trim().toLowerCase().email().max(254);

export async function signInWithGoogle(formData: FormData): Promise<void> {
  if (!isGoogleOAuthConfigured()) redirect("/login?error=Configuration");
  await signIn("google", {
    redirectTo: safeMfaCallback(formData.get("callbackUrl")),
  });
}

export async function signInToDemo(formData: FormData): Promise<void> {
  if (!isDemoAccountEnabled()) redirect("/login?error=Configuration");
  await signIn("demo", {
    redirectTo: safeMfaCallback(formData.get("callbackUrl")),
  });
}

export async function requestEmailSignInLink(
  _previousState: EmailSignInActionState,
  formData: FormData,
): Promise<EmailSignInActionState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address.",
    };
  }
  if (!isEmailSignInConfigured()) {
    return {
      status: "error",
      message: "Email sign-in is not configured on this server yet.",
    };
  }

  try {
    const responseUrl = await signIn("resend", {
      email: parsed.data,
      redirect: false,
      redirectTo: safeMfaCallback(formData.get("callbackUrl")),
    });
    const error = new URL(responseUrl).searchParams.get("error");
    if (error) throw new Error(error);

    return {
      status: "success",
      message:
        "Check your inbox for a one-time sign-in link. It expires in 15 minutes.",
      email: parsed.data,
    };
  } catch (error) {
    console.error("Email sign-in request failed", {
      error: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      status: "error",
      message: "We could not send a sign-in link. Wait a minute and try again.",
    };
  }
}

export async function signOutCurrentUser(): Promise<void> {
  await clearMfaSessionVerification();
  await signOut({ redirectTo: "/login" });
}
