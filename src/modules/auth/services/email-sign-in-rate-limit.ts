import "server-only";

import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import {
  EMAIL_SIGN_IN_EMAIL_LIMIT,
  EMAIL_SIGN_IN_IP_LIMIT,
  EMAIL_SIGN_IN_WINDOW_MS,
  evaluateEmailSignInPolicy,
} from "@/modules/auth/services/email-sign-in-policy";

const REQUEST_LOG_RETENTION_MS = 24 * 60 * 60 * 1000;

export class EmailSignInRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("Email sign-in requests are temporarily rate limited.");
    this.name = "EmailSignInRateLimitError";
  }
}

export function getEmailSignInClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  const candidate = forwarded?.split(",")[0]?.trim();
  return candidate || request.headers.get("x-real-ip")?.trim() || null;
}

function privateHash(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

function isTransactionConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

export async function recordEmailSignInRequest(
  email: string,
  request: Request,
): Promise<void> {
  const db = getDb();
  const secret = getServerEnv().AUTH_SECRET;
  const normalizedEmail = email.trim().toLowerCase();
  const emailHash = privateHash(normalizedEmail, secret);
  const clientIp = getEmailSignInClientIp(request);
  const ipHash = clientIp ? privateHash(clientIp, secret) : null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const now = new Date();
    const windowStart = new Date(now.getTime() - EMAIL_SIGN_IN_WINDOW_MS);
    const retentionStart = new Date(now.getTime() - REQUEST_LOG_RETENTION_MS);

    try {
      await db.$transaction(
        async (transaction) => {
          const [emailRequests, ipRequests] = await Promise.all([
            transaction.emailSignInRequest.findMany({
              where: { emailHash, createdAt: { gte: windowStart } },
              orderBy: { createdAt: "desc" },
              take: EMAIL_SIGN_IN_EMAIL_LIMIT,
              select: { createdAt: true },
            }),
            ipHash
              ? transaction.emailSignInRequest.findMany({
                  where: { ipHash, createdAt: { gte: windowStart } },
                  orderBy: { createdAt: "desc" },
                  take: EMAIL_SIGN_IN_IP_LIMIT,
                  select: { createdAt: true },
                })
              : Promise.resolve([]),
          ]);

          const decision = evaluateEmailSignInPolicy({
            now,
            emailRequestTimes: emailRequests.map(({ createdAt }) => createdAt),
            ipRequestTimes: ipRequests.map(({ createdAt }) => createdAt),
          });
          if (!decision.allowed) {
            throw new EmailSignInRateLimitError(decision.retryAfterSeconds);
          }

          await transaction.emailSignInRequest.create({
            data: { emailHash, ipHash },
          });
          await transaction.emailSignInRequest.deleteMany({
            where: { createdAt: { lt: retentionStart } },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      return;
    } catch (error) {
      if (error instanceof EmailSignInRateLimitError) throw error;
      if (attempt === 0 && isTransactionConflict(error)) continue;
      throw error;
    }
  }
}
