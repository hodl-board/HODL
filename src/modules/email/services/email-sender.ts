import "server-only";

import type { ReactNode } from "react";
import { Resend } from "resend";
import { getServerEnv } from "@/lib/env";
import { withApiRequestLog } from "@/modules/api-logs/api-request-logger";

export type EmailDeliveryResult =
  | { status: "sent"; id: string }
  | { status: "skipped"; reason: "not_configured" };

interface TransactionalEmailInput {
  to: string | string[];
  subject: string;
  react: ReactNode;
  idempotencyKey?: string;
  userId?: string;
  operation?: string;
}

let resendClient: Resend | undefined;

function getResendClient(apiKey: string): Resend {
  resendClient ??= new Resend(apiKey);
  return resendClient;
}

export async function sendTransactionalEmail(
  input: TransactionalEmailInput,
): Promise<EmailDeliveryResult> {
  const env = getServerEnv();

  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    return { status: "skipped", reason: "not_configured" };
  }

  return withApiRequestLog(
    {
      provider: "RESEND",
      operation: input.operation ?? "transactional_email",
      method: "POST",
      userId: input.userId,
    },
    async () => {
      const { data, error } = await getResendClient(
        env.RESEND_API_KEY!,
      ).emails.send(
        {
          from: env.RESEND_FROM_EMAIL!,
          to: input.to,
          subject: input.subject,
          react: input.react,
          replyTo: env.RESEND_REPLY_TO_EMAIL,
        },
        input.idempotencyKey
          ? { idempotencyKey: input.idempotencyKey }
          : undefined,
      );

      if (error) {
        throw new Error(`Resend rejected the email: ${error.message}`);
      }

      if (!data?.id) {
        throw new Error(
          "Resend accepted the request without returning an email ID",
        );
      }

      return { status: "sent" as const, id: data.id };
    },
  );
}
