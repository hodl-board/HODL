import "server-only";

import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import {
  evaluatePasswordSignInPolicy,
  PASSWORD_SIGN_IN_EMAIL_LIMIT,
  PASSWORD_SIGN_IN_IP_LIMIT,
  PASSWORD_SIGN_IN_WINDOW_MS,
} from "@/modules/auth/services/password-sign-in-policy";

const ATTEMPT_RETENTION_MS = 24 * 60 * 60 * 1000;

export class PasswordSignInRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("Password sign-in is temporarily rate limited.");
    this.name = "PasswordSignInRateLimitError";
  }
}

function privateHash(value: string): string {
  return createHmac("sha256", getServerEnv().AUTH_SECRET)
    .update(value)
    .digest("hex");
}

function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    null
  );
}

function isTransactionConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

export async function beginPasswordSignInAttempt(
  email: string,
  request: Request,
): Promise<{ id: string; emailHash: string }> {
  const emailHash = privateHash(email);
  const ip = clientIp(request);
  const ipHash = ip ? privateHash(ip) : null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await getDb().$transaction(
        async (transaction) => {
          const now = new Date();
          const windowStart = new Date(
            now.getTime() - PASSWORD_SIGN_IN_WINDOW_MS,
          );
          const retentionStart = new Date(now.getTime() - ATTEMPT_RETENTION_MS);
          const [emailFailures, ipFailures] = await Promise.all([
            transaction.passwordSignInAttempt.findMany({
              where: {
                emailHash,
                successful: false,
                createdAt: { gte: windowStart },
              },
              orderBy: { createdAt: "desc" },
              take: PASSWORD_SIGN_IN_EMAIL_LIMIT,
              select: { createdAt: true },
            }),
            ipHash
              ? transaction.passwordSignInAttempt.findMany({
                  where: {
                    ipHash,
                    successful: false,
                    createdAt: { gte: windowStart },
                  },
                  orderBy: { createdAt: "desc" },
                  take: PASSWORD_SIGN_IN_IP_LIMIT,
                  select: { createdAt: true },
                })
              : Promise.resolve([]),
          ]);
          const decision = evaluatePasswordSignInPolicy({
            now,
            emailFailureTimes: emailFailures.map(({ createdAt }) => createdAt),
            ipFailureTimes: ipFailures.map(({ createdAt }) => createdAt),
          });
          if (!decision.allowed) {
            throw new PasswordSignInRateLimitError(decision.retryAfterSeconds);
          }

          const reserved = await transaction.passwordSignInAttempt.create({
            data: { emailHash, ipHash, successful: false },
            select: { id: true },
          });
          await transaction.passwordSignInAttempt.deleteMany({
            where: { createdAt: { lt: retentionStart } },
          });
          return { id: reserved.id, emailHash };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof PasswordSignInRateLimitError) throw error;
      if (attempt === 0 && isTransactionConflict(error)) continue;
      throw error;
    }
  }
  throw new Error("Password sign-in attempt could not be reserved.");
}

export async function completeSuccessfulPasswordSignIn({
  id,
  emailHash,
}: {
  id: string;
  emailHash: string;
}): Promise<void> {
  await getDb().$transaction([
    getDb().passwordSignInAttempt.update({
      where: { id },
      data: { successful: true },
    }),
    getDb().passwordSignInAttempt.deleteMany({
      where: { emailHash, successful: false, id: { not: id } },
    }),
  ]);
}
