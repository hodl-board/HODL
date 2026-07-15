import "server-only";

import { createHash } from "node:crypto";
import { recordEmailSignInRequest } from "@/modules/auth/services/email-sign-in-rate-limit";
import { sendTransactionalEmail } from "@/modules/email/services/email-sender";
import { EmailSignInLink } from "@/modules/email/templates/email-sign-in-link";

interface SendEmailSignInLinkInput {
  email: string;
  signInUrl: string;
  token: string;
  request: Request;
}

export async function sendEmailSignInLink({
  email,
  signInUrl,
  token,
  request,
}: SendEmailSignInLinkInput): Promise<void> {
  await recordEmailSignInRequest(email, request);
  const tokenDigest = createHash("sha256").update(token).digest("hex");
  const result = await sendTransactionalEmail({
    to: email,
    subject: "Your HODL sign-in link",
    react: EmailSignInLink({ signInUrl }),
    idempotencyKey: `email-sign-in-${tokenDigest}`,
    operation: "email_sign_in",
  });

  if (result.status !== "sent") {
    throw new Error("Email sign-in delivery is not configured.");
  }
}
