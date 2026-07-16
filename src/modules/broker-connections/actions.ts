"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getDb } from "@/lib/db";
import type { SensitiveActionState } from "@/modules/auth/sensitive-action-state";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { verifySensitiveActionMfa } from "@/modules/auth/services/sensitive-action-mfa";
import { BinanceApiError } from "@/modules/broker-connections/clients/binance-api-client";
import type { BinanceActionState } from "@/modules/broker-connections/connection-action-state";
import { sealBinanceCredentials } from "@/modules/broker-connections/services/binance-credentials";
import { BinanceConnectionConfigurationError } from "@/modules/broker-connections/services/binance-connection-validation";
import {
  ONLINE_SYNC_SERVER_COOLDOWN_MS,
  RUNNING_SYNC_STALE_AFTER_MS,
} from "@/modules/broker-connections/online-sync-policy";
import { syncBinanceConnection } from "@/modules/broker-connections/services/binance-sync";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const connectSchema = z.object({
  apiKey: z.string().trim().min(16).max(255),
  secretKey: z.string().trim().min(16).max(255),
});

const connectionIdSchema = z.string().cuid();

function actionError(error: unknown): string {
  if (error instanceof BinanceApiError) {
    if (error.status === 451) {
      return "Binance does not serve API requests from this server region (HTTP 451). Run HODL from a Binance-supported region.";
    }
    if (error.code === -2015) {
      return "Binance rejected this key. Check the key, IP allowlist, and read permission.";
    }
    if (error.code === -1021) {
      return "The server clock is outside Binance's allowed window. Please try again.";
    }
    return error.message;
  }
  if (error instanceof Error && error.message === "Unauthorized") {
    return "Your session expired. Sign in again.";
  }
  if (error instanceof z.ZodError) {
    return "The server credential encryption key is invalid. Generate a Base64-encoded 32-byte ENCRYPTION_KEY and restart HODL.";
  }
  if (error instanceof BinanceConnectionConfigurationError) {
    return error.message;
  }
  return "The Binance request could not be completed.";
}

function refreshPortfolio(): void {
  revalidatePath("/", "layout");
}

export async function connectBinance(
  _previousState: BinanceActionState,
  formData: FormData,
): Promise<BinanceActionState> {
  const parsed = connectSchema.safeParse({
    apiKey: formData.get("apiKey"),
    secretKey: formData.get("secretKey"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid Binance API key and secret key.",
    };
  }

  let userId: string;
  try {
    userId = await requireCurrentUserId();
  } catch (error) {
    return { status: "error", message: actionError(error) };
  }

  const db = getDb();
  const recentAttempts = await db.auditLog.count({
    where: {
      userId,
      action: {
        in: ["BINANCE_CREDENTIALS_SAVED", "BINANCE_CONNECTION_FAILED"],
      },
      createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) },
    },
  });
  if (recentAttempts >= 5) {
    return {
      status: "error",
      message: "Too many connection attempts. Wait five minutes and try again.",
    };
  }

  let connectionId: string | undefined;
  try {
    const connection = await db.brokerConnection.upsert({
      where: {
        userId_broker_displayName: {
          userId,
          broker: "BINANCE",
          displayName: "Binance Spot",
        },
      },
      create: {
        userId,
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
        userId,
        action: "BINANCE_CREDENTIALS_SAVED",
        entityType: "BrokerConnection",
        entityId: connection.id,
        metadata: { encrypted: true },
      },
    });

    const result = await syncBinanceConnection(userId, connection.id);
    await captureCurrentPortfolioSnapshots(userId);
    refreshPortfolio();
    return {
      status: "success",
      message: `Binance connected: ${result.holdings} holdings and ${result.transactions} transactions synchronized.`,
    };
  } catch (error) {
    const message = actionError(error);
    if (connectionId) {
      await db.$transaction([
        db.brokerConnection.update({
          where: { id: connectionId },
          data: { status: "ERROR", lastError: message },
        }),
        db.auditLog.create({
          data: {
            userId,
            action: "BINANCE_CONNECTION_FAILED",
            entityType: "BrokerConnection",
            entityId: connectionId,
            metadata: { reason: message, credentialsRetained: true },
          },
        }),
      ]);
      refreshPortfolio();
      return {
        status: "error",
        message: `API credentials were encrypted and saved. ${message} You can retry without entering them again.`,
      };
    }

    await db.auditLog.create({
      data: {
        userId,
        action: "BINANCE_CONNECTION_FAILED",
        entityType: "BrokerConnection",
        metadata: { reason: message, credentialsRetained: false },
      },
    });
    return { status: "error", message };
  }
}

export async function syncBinance(
  _previousState: BinanceActionState,
  formData: FormData,
): Promise<BinanceActionState> {
  const parsed = connectionIdSchema.safeParse(formData.get("connectionId"));
  if (!parsed.success) {
    return { status: "error", message: "Invalid Binance connection." };
  }

  try {
    const userId = await requireCurrentUserId();
    const result = await syncBinanceConnection(userId, parsed.data);
    await captureCurrentPortfolioSnapshots(userId);
    refreshPortfolio();
    return {
      status: "success",
      message: `Sync complete: ${result.holdings} holdings and ${result.transactions} new or updated transactions.`,
    };
  } catch (error) {
    refreshPortfolio();
    return { status: "error", message: actionError(error) };
  }
}

export async function syncCurrentUserBinance(): Promise<void> {
  const userId = await requireCurrentUserId();
  const db = getDb();
  const connection = await db.brokerConnection.findFirst({
    where: {
      userId,
      broker: "BINANCE",
      status: { not: "DISCONNECTED" },
      encryptedCredentials: { not: null },
    },
    orderBy: { createdAt: "desc" },
  });
  if (!connection) return;

  const now = Date.now();
  if (
    connection.lastSyncAt &&
    now - connection.lastSyncAt.getTime() < ONLINE_SYNC_SERVER_COOLDOWN_MS
  ) {
    return;
  }

  const runningJob = await db.syncJob.findFirst({
    where: {
      brokerConnectionId: connection.id,
      status: "RUNNING",
      startedAt: {
        gte: new Date(now - RUNNING_SYNC_STALE_AFTER_MS),
      },
    },
    select: { id: true },
  });
  if (runningJob) return;

  try {
    await syncBinanceConnection(userId, connection.id);
    await captureCurrentPortfolioSnapshots(userId);
    refreshPortfolio();
  } catch {
    // The sync service records the failure and the next online interval retries.
  }
}

export async function disconnectBinance(
  _previousState: SensitiveActionState,
  formData: FormData,
): Promise<SensitiveActionState> {
  const parsed = connectionIdSchema.safeParse(formData.get("connectionId"));
  if (!parsed.success) {
    return { status: "error", message: "Invalid Binance connection." };
  }
  const deleteData = formData.get("deleteData") === "on";

  try {
    const userId = await requireCurrentUserId();
    const mfa = await verifySensitiveActionMfa(userId, formData.get("mfaCode"));
    if (!mfa.ok) return { status: "error", message: mfa.message };

    const db = getDb();
    const connection = await db.brokerConnection.findFirst({
      where: { id: parsed.data, userId, broker: "BINANCE" },
      select: { id: true },
    });
    if (!connection) {
      return { status: "error", message: "Binance connection not found." };
    }

    await db.$transaction(async (tx) => {
      await tx.brokerConnection.update({
        where: { id: connection.id },
        data: {
          status: "DISCONNECTED",
          encryptedCredentials: null,
          permissions: Prisma.JsonNull,
          lastError: null,
        },
      });
      if (deleteData) {
        await tx.investmentAccount.deleteMany({
          where: { brokerConnectionId: connection.id },
        });
      } else {
        await tx.investmentAccount.updateMany({
          where: { brokerConnectionId: connection.id },
          data: { isActive: false },
        });
      }
      await tx.auditLog.create({
        data: {
          userId,
          action: "BINANCE_CONNECTION_DISCONNECTED",
          entityType: "BrokerConnection",
          entityId: connection.id,
          metadata: { dataDeleted: deleteData },
        },
      });
    });
    refreshPortfolio();
    return {
      status: "success",
      message: deleteData
        ? "Binance disconnected. Synchronized portfolio data was deleted."
        : "Binance disconnected. Synchronized portfolio data was retained.",
    };
  } catch (error) {
    return { status: "error", message: actionError(error) };
  }
}
