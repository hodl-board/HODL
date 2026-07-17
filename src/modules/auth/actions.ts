"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { Prisma } from "@prisma/client";
import { signIn, signOut } from "@/auth";
import { getDb } from "@/lib/db";
import type { EmailSignInActionState } from "@/modules/auth/email-sign-in-action-state";
import type { PasswordAuthActionState } from "@/modules/auth/password-auth-action-state";
import { isEmailSignInConfigured } from "@/modules/auth/services/email-sign-in-config";
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";
import { clearMfaSessionVerification } from "@/modules/auth/services/mfa-session";
import { isGoogleOAuthConfigured } from "@/modules/auth/services/google-oauth";
import { isDemoAccountEnabled } from "@/modules/auth/services/demo-account";
import { hashPassword } from "@/modules/auth/services/password-hash";
import {
  normalizedEmailSchema,
  passwordRegistrationSchema,
  passwordSignInSchema,
} from "@/modules/auth/services/password-policy";
import { rememberLoginSessionPreference } from "@/modules/auth/services/login-session-preference";

const emailSchema = normalizedEmailSchema;

function rememberFromFormData(formData: FormData): boolean {
  return (
    formData.get("remember") === "true" || formData.get("remember") === "on"
  );
}

export async function signInWithGoogle(formData: FormData): Promise<void> {
  if (!isGoogleOAuthConfigured()) redirect("/login?error=Configuration");
  await rememberLoginSessionPreference(rememberFromFormData(formData));
  await signIn("google", {
    redirectTo: safeMfaCallback(formData.get("callbackUrl")),
  });
}

export async function signInToDemo(formData: FormData): Promise<void> {
  if (!isDemoAccountEnabled()) redirect("/login?error=Configuration");
  await rememberLoginSessionPreference(rememberFromFormData(formData));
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

  const user = await getDb().user.findUnique({
    where: { email: parsed.data },
    select: { id: true },
  });
  if (!user) {
    return {
      status: "error",
      message: "No account uses this email yet. Create an account first.",
      email: parsed.data,
    };
  }

  try {
    await rememberLoginSessionPreference(rememberFromFormData(formData));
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

export async function signInWithPassword(
  _previousState: PasswordAuthActionState,
  formData: FormData,
): Promise<PasswordAuthActionState> {
  const parsed = passwordSignInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    remember: rememberFromFormData(formData),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address and password.",
    };
  }

  try {
    await rememberLoginSessionPreference(parsed.data.remember);
    await signIn("password", {
      ...parsed.data,
      redirectTo: safeMfaCallback(formData.get("callbackUrl")),
    });
    return { status: "success", message: "Signing in..." };
  } catch (error) {
    if (error instanceof AuthError) {
      const code = "code" in error ? error.code : undefined;
      return {
        status: "error",
        message:
          code === "rate_limited"
            ? "Too many sign-in attempts. Wait 15 minutes and try again."
            : "Email or password is incorrect, or the email is not verified.",
      };
    }
    throw error;
  }
}

export async function registerWithPassword(
  _previousState: PasswordAuthActionState,
  formData: FormData,
): Promise<PasswordAuthActionState> {
  const parsed = passwordRegistrationSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    remember: rememberFromFormData(formData),
  });
  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Check the highlighted registration details.",
      fieldErrors: {
        name: flattened.name?.[0],
        email: flattened.email?.[0],
        password: flattened.password?.[0],
        confirmPassword: flattened.confirmPassword?.[0],
      },
    };
  }
  if (!isEmailSignInConfigured()) {
    return {
      status: "error",
      message: "Email registration is not configured on this server yet.",
    };
  }

  const { name, email, password, remember } = parsed.data;
  let createdUserId: string | null = null;
  try {
    const passwordHash = await hashPassword(password);
    const user = await getDb().user.create({
      data: { name, email, passwordHash },
      select: { id: true },
    });
    createdUserId = user.id;
    await getDb().auditLog.create({
      data: {
        userId: user.id,
        action: "USER_REGISTERED",
        entityType: "User",
        entityId: user.id,
        metadata: { source: "password_registration", emailVerified: false },
      },
    });

    await rememberLoginSessionPreference(remember);
    const responseUrl = await signIn("resend", {
      email,
      redirect: false,
      redirectTo: safeMfaCallback(formData.get("callbackUrl")),
    });
    const error = new URL(responseUrl).searchParams.get("error");
    if (error) throw new Error(error);

    return {
      status: "success",
      message:
        "Account created. Check your email to verify it and finish signing in.",
      fieldErrors: undefined,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        status: "error",
        message:
          "An account with this email already exists. Sign in instead; existing users can add a password in Settings.",
      };
    }
    if (createdUserId) {
      try {
        await getDb().user.deleteMany({
          where: {
            id: createdUserId,
            emailVerified: null,
            authAccounts: { none: {} },
            brokerConnections: { none: {} },
            accounts: { none: {} },
          },
        });
      } catch {
        // The unverified account remains recoverable through an email sign-in
        // link if cleanup itself fails.
      }
    }
    console.error("Password registration failed", {
      error: error instanceof Error ? error.name : "UnknownError",
    });
    return {
      status: "error",
      message: "Account registration could not be completed. Please try again.",
    };
  }
}

export async function signOutCurrentUser(): Promise<void> {
  await clearMfaSessionVerification();
  await signOut({ redirectTo: "/login" });
}
