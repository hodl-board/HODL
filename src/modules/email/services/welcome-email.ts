import "server-only";

import { getServerEnv } from "@/lib/env";
import { WelcomeEmail } from "@/modules/email/templates/welcome-email";
import {
  sendTransactionalEmail,
  type EmailDeliveryResult,
} from "@/modules/email/services/email-sender";

interface SendWelcomeEmailInput {
  userId: string;
  email: string;
  name?: string | null;
}

export async function sendWelcomeEmail({
  userId,
  email,
  name,
}: SendWelcomeEmailInput): Promise<EmailDeliveryResult> {
  const appUrl = getServerEnv().AUTH_URL ?? "http://localhost:3000";
  const dashboardUrl = new URL("/dashboard", appUrl).toString();

  return sendTransactionalEmail({
    to: email,
    subject: "Welcome to HODL",
    react: WelcomeEmail({ name, dashboardUrl }),
    idempotencyKey: `welcome-user-${userId}`,
    userId,
    operation: "welcome_email",
  });
}
