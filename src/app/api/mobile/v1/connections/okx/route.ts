import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { OkxApiError } from "@/modules/broker-connections/clients/okx-api-client";
import { sealOkxCredentials } from "@/modules/broker-connections/services/okx-credentials";
import { OkxConnectionConfigurationError } from "@/modules/broker-connections/services/okx-connection-validation";
import { syncOkxConnection } from "@/modules/broker-connections/services/okx-sync";
import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import { getOkxConnectionForUser } from "@/modules/portfolio/data/portfolio-dal";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const credentialsSchema = z.object({
  apiKey: z.string().trim().min(8).max(255),
  secretKey: z.string().trim().min(8).max(255),
  passphrase: z.string().min(1).max(255),
});

function safeMessage(error: unknown) {
  if (error instanceof OkxApiError) {
    if (["50113", "50114", "50119"].includes(error.code ?? "")) {
      return "OKX rejected the key, Secret key, Passphrase, signature, or IP allowlist.";
    }
    if (error.code === "50102") {
      return "The server clock is outside OKX's allowed window. Please try again.";
    }
    if (error.status === 429 || error.code === "50011") {
      return "OKX rate limit reached. Wait before synchronizing again.";
    }
    return error.message;
  }
  if (error instanceof OkxConnectionConfigurationError) return error.message;
  if (error instanceof z.ZodError) {
    return "The server credential encryption key is invalid.";
  }
  return "The OKX request could not be completed.";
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
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const parsed = credentialsSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return mobileJson(
      request,
      {
        error: "INVALID_OKX_CREDENTIALS",
        message: "Enter a valid OKX API key, Secret key, and Passphrase.",
      },
      { status: 400 },
    );
  }

  const db = getDb();
  const recentAttempts = await db.auditLog.count({
    where: {
      userId: identity.userId,
      action: { in: ["OKX_CREDENTIALS_SAVED", "OKX_CONNECTION_FAILED"] },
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
    const encryptedCredentials = sealOkxCredentials(parsed.data);
    const connection = await db.brokerConnection.upsert({
      where: {
        userId_broker_displayName: {
          userId: identity.userId,
          broker: "OKX",
          displayName: "OKX Account",
        },
      },
      create: {
        userId: identity.userId,
        broker: "OKX",
        displayName: "OKX Account",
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
        action: "OKX_CREDENTIALS_SAVED",
        entityType: "BrokerConnection",
        entityId: connection.id,
        metadata: { encrypted: true, client: "ios" },
      },
    });
    const result = await syncOkxConnection(identity.userId, connection.id);
    await captureCurrentPortfolioSnapshots(identity.userId);
    return mobileJson(request, {
      message: `OKX connected: ${result.holdings} holdings and ${result.transactions} transactions synchronized.`,
      connection: await getOkxConnectionForUser(identity.userId),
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
            action: "OKX_CONNECTION_FAILED",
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
        error: "OKX_CONNECTION_FAILED",
        message: connectionId
          ? `API credentials were encrypted and saved. ${message}`
          : message,
      },
      { status: 422 },
    );
  }
}
