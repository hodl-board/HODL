import "server-only";

import { notFound } from "next/navigation";
import { requireAuthenticatedSession } from "@/modules/auth/services/current-user";

const DEFAULT_ADMIN_EMAIL = "support@hodlboard.com";

function configuredAdminEmails(): Set<string> {
  const configured = process.env.ADMIN_EMAILS ?? DEFAULT_ADMIN_EMAIL;
  return new Set(
    configured
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(
    email && configuredAdminEmails().has(email.trim().toLowerCase()),
  );
}

export async function requireAdminSession() {
  const session = await requireAuthenticatedSession();
  if (!isAdminEmail(session.user.email)) notFound();
  return session;
}
