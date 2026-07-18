import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { BinanceApiError } from "@/modules/broker-connections/clients/binance-api-client";
import { sealBinanceCredentials } from "@/modules/broker-connections/services/binance-credentials";
import { BinanceConnectionConfigurationError } from "@/modules/broker-connections/services/binance-connection-validation";
import { syncBinanceConnection } from "@/modules/broker-connections/services/binance-sync";
import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";
import { getBinanceConnectionForUser } from "@/modules/portfolio/data/portfolio-dal";

const credentialsSchema = z.object({
  apiKey: z.string().trim().min(16).max(255),
  secretKey: z.string().trim().min(16).max(255),
});

function safeMessage(error: unknown) {
  if (error instanceof BinanceApiError) {
    if (error.status === 451) {
      return "Binance does not serve API requests from this server region (HTTP 451).";
    }
    if (error.code === -2015) {
      return "Binance rejected this key. Check the key, IP allowlist, and read permission.";
    }
    if (error.code === -1021) {
      return "The server clock is outside Binance's allowed window. Please try again.";
    }
    return error.message;
  }
  if (error instanceof BinanceConnectionConfigurationError) {
    return error.message;
  }
  if (error instanceof z.ZodError) {
    return "The server credential encryption key is invalid.";
  }
  return "The Binance request could not be completed.";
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
        error: "INVALID_BINANCE_CREDENTIALS",
        message: "Enter a valid Binance API key and secret key.",
      },
      { status: 400 },
    );
  }

  const db = getDb();
  const recentAttempts = await db.auditLog.count({
    where: {
      userId: identity.userId,
      action: {
        in: ["BINANCE_CREDENTIALS_SAVED", "BINANCE_CONNECTION_FAILED"],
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
    const connection = await db.brokerConnection.upsert({
      where: {
        userId_broker_displayName: {
          userId: identity.userId,
          broker: "BINANCE",
          displayName: "Binance Spot",
        },
      },
      create: {
        userId: identity.userId,
        broker: "BINANCE",
        displayName: "Binance Spot",
        status: "PENDING",
        encryptedCredentials: sealBinanceCredentials(parsed.data),
        permissions: Prisma.JsonNull,
      },
      update: {
        status: "PENDING",
        encryptedCredentials: sealBinanceCredentials(parsed.data),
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
        action: "BINANCE_CREDENTIALS_SAVED",
        entityType: "BrokerConnection",
        entityId: connection.id,
        metadata: { encrypted: true, client: "ios" },
      },
    });

    const result = await syncBinanceConnection(identity.userId, connection.id);
    await captureCurrentPortfolioSnapshots(identity.userId);
    const binanceConnection = await getBinanceConnectionForUser(
      identity.userId,
    );
    return mobileJson(
      request,
      {
        message: `Binance connected: ${result.holdings} holdings and ${result.transactions} transactions synchronized.`,
        binanceConnection,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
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
            action: "BINANCE_CONNECTION_FAILED",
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
      return mobileJson(
        request,
        {
          error: "BINANCE_CONNECTION_FAILED",
          message: `API credentials were encrypted and saved. ${message}`,
        },
        { status: 422 },
      );
    }
    await db.auditLog.create({
      data: {
        userId: identity.userId,
        action: "BINANCE_CONNECTION_FAILED",
        entityType: "BrokerConnection",
        metadata: {
          reason: message,
          credentialsRetained: false,
          client: "ios",
        },
      },
    });
    return mobileJson(
      request,
      { error: "BINANCE_CONNECTION_FAILED", message },
      { status: 422 },
    );
  }
}
