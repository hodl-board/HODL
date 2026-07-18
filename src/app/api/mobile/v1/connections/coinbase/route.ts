import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { CoinbaseApiError } from "@/modules/broker-connections/clients/coinbase-api-client";
import { CoinbaseConnectionConfigurationError } from "@/modules/broker-connections/services/coinbase-connection-validation";
import {
  CoinbaseCredentialConfigurationError,
  sealCoinbaseCredentials,
} from "@/modules/broker-connections/services/coinbase-credentials";
import { syncCoinbaseConnection } from "@/modules/broker-connections/services/coinbase-sync";
import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import { getCoinbaseConnectionForUser } from "@/modules/portfolio/data/portfolio-dal";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const credentialsSchema = z.object({
  keyName: z
    .string()
    .trim()
    .regex(/^organizations\/[^/]+\/apiKeys\/[^/]+$/)
    .max(255),
  privateKey: z.string().trim().min(40).max(10_000),
});

function safeMessage(error: unknown) {
  if (error instanceof CoinbaseApiError) {
    if (error.status === 401 || error.status === 403) {
      return "Coinbase rejected the API key, signature, permission, or IP allowlist.";
    }
    if (error.status === 429) {
      return "Coinbase rate limit reached. Wait before synchronizing again.";
    }
    return error.message;
  }
  if (
    error instanceof CoinbaseConnectionConfigurationError ||
    error instanceof CoinbaseCredentialConfigurationError
  )
    return error.message;
  if (error instanceof z.ZodError)
    return "The server credential encryption key is invalid.";
  return "The Coinbase request could not be completed.";
}

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function POST(request: Request) {
  if (invalidMobileOrigin(request)) {
    return mobileJson(
      request,
      { error: "ORIGIN_NOT_ALLOWED" },
      { status: 403 },
    );
  }
  const identity = await requireMobileIdentity(request);
  if (!identity)
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  const parsed = credentialsSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return mobileJson(
      request,
      {
        error: "INVALID_COINBASE_CREDENTIALS",
        message: "Enter a valid Coinbase key name and API secret.",
      },
      { status: 400 },
    );
  }

  const db = getDb();
  const recentAttempts = await db.auditLog.count({
    where: {
      userId: identity.userId,
      action: {
        in: ["COINBASE_CREDENTIALS_SAVED", "COINBASE_CONNECTION_FAILED"],
      },
      createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
    },
  });
  if (recentAttempts >= 5) {
    return mobileJson(
      request,
      {
        error: "RATE_LIMITED",
        message:
          "Too many connection attempts. Wait five minutes and try again.",
      },
      { status: 429 },
    );
  }

  let connectionId: string | undefined;
  try {
    const encryptedCredentials = sealCoinbaseCredentials(parsed.data);
    const connection = await db.brokerConnection.upsert({
      where: {
        userId_broker_displayName: {
          userId: identity.userId,
          broker: "COINBASE",
          displayName: "Coinbase Account",
        },
      },
      create: {
        userId: identity.userId,
        broker: "COINBASE",
        displayName: "Coinbase Account",
        status: "PENDING",
        encryptedCredentials,
        permissions: Prisma.JsonNull,
      },
      update: {
        status: "PENDING",
        encryptedCredentials,
        syncCursor: Prisma.JsonNull,
        lastSuccessfulSyncAt: null,
        permissions: Prisma.JsonNull,
        lastError: null,
      },
    });
    connectionId = connection.id;
    await db.auditLog.create({
      data: {
        userId: identity.userId,
        action: "COINBASE_CREDENTIALS_SAVED",
        entityType: "BrokerConnection",
        entityId: connection.id,
        metadata: { encrypted: true, client: "ios" },
      },
    });
    const result = await syncCoinbaseConnection(identity.userId, connection.id);
    await captureCurrentPortfolioSnapshots(identity.userId);
    return mobileJson(request, {
      message: `Coinbase connected: ${result.holdings} holdings and ${result.transactions} transactions synchronized.`,
      connection: await getCoinbaseConnectionForUser(identity.userId),
    });
  } catch (error) {
    const message = safeMessage(error);
    if (connectionId) {
      await db.$transaction([
        db.brokerConnection.update({
          where: { id: connectionId },
          data: { status: "ERROR", lastError: message },
        }),
        db.auditLog.create({
          data: {
            userId: identity.userId,
            action: "COINBASE_CONNECTION_FAILED",
            entityType: "BrokerConnection",
            entityId: connectionId,
            metadata: {
              reason: message,
              credentialsRetained: true,
              client: "ios",
            },
          },
        }),
      ]);
    }
    return mobileJson(
      request,
      {
        error: "COINBASE_CONNECTION_FAILED",
        message: connectionId
          ? `API credentials were encrypted and saved. ${message}`
          : message,
      },
      { status: 422 },
    );
  }
}
