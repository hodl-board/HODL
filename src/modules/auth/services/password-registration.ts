import "server-only";

import { Prisma } from "@prisma/client";
import { signIn } from "@/auth";
import { getDb } from "@/lib/db";
import { isEmailSignInConfigured } from "@/modules/auth/services/email-sign-in-config";
import { hashPassword } from "@/modules/auth/services/password-hash";
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";

export type PasswordRegistrationResult =
  | { ok: true }
  | {
      ok: false;
      reason: "not_configured" | "email_exists" | "failed";
    };

export async function createPasswordAccount(input: {
  name: string;
  email: string;
  password: string;
  callbackUrl?: string;
}): Promise<PasswordRegistrationResult> {
  if (!isEmailSignInConfigured()) {
    return { ok: false, reason: "not_configured" };
  }

  let createdUserId: string | null = null;
  try {
    const passwordHash = await hashPassword(input.password);
    const user = await getDb().user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
      select: { id: true },
    });
    createdUserId = user.id;

    await getDb().auditLog.create({
      data: {
        userId: user.id,
        action: "USER_REGISTERED",
        entityType: "User",
        entityId: user.id,
        metadata: {
          source: "password_registration",
          emailVerified: false,
        },
      },
    });

    const responseUrl = await signIn("resend", {
      email: input.email,
      redirect: false,
      redirectTo: safeMfaCallback(input.callbackUrl),
    });
    const error = new URL(responseUrl).searchParams.get("error");
    if (error) throw new Error(error);

    return { ok: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: false, reason: "email_exists" };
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
    return { ok: false, reason: "failed" };
  }
}
