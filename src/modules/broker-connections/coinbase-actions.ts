"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import type { SensitiveActionState } from "@/modules/auth/sensitive-action-state";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { verifySensitiveActionMfa } from "@/modules/auth/services/sensitive-action-mfa";
import { CoinbaseApiError } from "@/modules/broker-connections/clients/coinbase-api-client";
import type { CoinbaseActionState } from "@/modules/broker-connections/connection-action-state";
import {
  ONLINE_SYNC_SERVER_COOLDOWN_MS,
  RUNNING_SYNC_STALE_AFTER_MS,
} from "@/modules/broker-connections/online-sync-policy";
import { CoinbaseConnectionConfigurationError } from "@/modules/broker-connections/services/coinbase-connection-validation";
import {
  CoinbaseCredentialConfigurationError,
  sealCoinbaseCredentials,
} from "@/modules/broker-connections/services/coinbase-credentials";
import { syncCoinbaseConnection } from "@/modules/broker-connections/services/coinbase-sync";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const connectSchema = z.object({
  keyName: z
    .string()
    .trim()
    .regex(/^organizations\/[^/]+\/apiKeys\/[^/]+$/)
    .max(255),
  privateKey: z.string().trim().min(40).max(10_000),
});
const connectionIdSchema = z.string().cuid();

function actionError(error: unknown): string {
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
  ) {
    return error.message;
  }
  if (error instanceof Error && error.message === "Unauthorized") {
    return "Your session expired. Sign in again.";
  }
  if (error instanceof z.ZodError) {
    return "The server credential encryption key is invalid. Generate a Base64-encoded 32-byte ENCRYPTION_KEY and restart HODL.";
  }
  return "The Coinbase request could not be completed.";
}

function refreshPortfolio(): void {
  revalidatePath("/", "layout");
}

export async function connectCoinbase(
  _previousState: CoinbaseActionState,
  formData: FormData,
): Promise<CoinbaseActionState> {
  const parsed = connectSchema.safeParse({
    keyName: formData.get("coinbaseCredentialA"),
    privateKey: formData.get("coinbaseCredentialB"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid Coinbase key name and API secret.",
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
        in: ["COINBASE_CREDENTIALS_SAVED", "COINBASE_CONNECTION_FAILED"],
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
    const encryptedCredentials = sealCoinbaseCredentials(parsed.data);
    const connection = await db.brokerConnection.upsert({
      where: {
        userId_broker_displayName: {
          userId,
          broker: "COINBASE",
          displayName: "Coinbase Account",
        },
      },
      create: {
        userId,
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
        userId,
        action: "COINBASE_CREDENTIALS_SAVED",
        entityType: "BrokerConnection",
        entityId: connection.id,
        metadata: { encrypted: true },
      },
    });
    const result = await syncCoinbaseConnection(userId, connection.id);
    await captureCurrentPortfolioSnapshots(userId);
    refreshPortfolio();
    return {
      status: "success",
      message: `Coinbase connected: ${result.holdings} holdings and ${result.transactions} transactions synchronized.`,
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
            action: "COINBASE_CONNECTION_FAILED",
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
    return { status: "error", message };
  }
}

export async function syncCoinbase(
  _previousState: CoinbaseActionState,
  formData: FormData,
): Promise<CoinbaseActionState> {
  const parsed = connectionIdSchema.safeParse(formData.get("connectionId"));
  if (!parsed.success) {
    return { status: "error", message: "Invalid Coinbase connection." };
  }
  try {
    const userId = await requireCurrentUserId();
    const result = await syncCoinbaseConnection(userId, parsed.data);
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

export async function syncCurrentUserCoinbase(): Promise<void> {
  const userId = await requireCurrentUserId();
  const db = getDb();
  const connection = await db.brokerConnection.findFirst({
    where: {
      userId,
      broker: "COINBASE",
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
      startedAt: { gte: new Date(now - RUNNING_SYNC_STALE_AFTER_MS) },
    },
    select: { id: true },
  });
  if (runningJob) return;
  try {
    await syncCoinbaseConnection(userId, connection.id);
    await captureCurrentPortfolioSnapshots(userId);
    refreshPortfolio();
  } catch {
    // The sync service records the failure and the next online interval retries.
  }
}

export async function disconnectCoinbase(
  _previousState: SensitiveActionState,
  formData: FormData,
): Promise<SensitiveActionState> {
  const parsed = connectionIdSchema.safeParse(formData.get("connectionId"));
  if (!parsed.success) {
    return { status: "error", message: "Invalid Coinbase connection." };
  }
  const deleteData = formData.get("deleteData") === "on";
  try {
    const userId = await requireCurrentUserId();
    const mfa = await verifySensitiveActionMfa(userId, formData.get("mfaCode"));
    if (!mfa.ok) return { status: "error", message: mfa.message };
    const db = getDb();
    const connection = await db.brokerConnection.findFirst({
      where: { id: parsed.data, userId, broker: "COINBASE" },
      select: { id: true },
    });
    if (!connection) {
      return { status: "error", message: "Coinbase connection not found." };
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
          action: "COINBASE_CONNECTION_DISCONNECTED",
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
        ? "Coinbase disconnected. Synchronized portfolio data was deleted."
        : "Coinbase disconnected. Synchronized portfolio data was retained.",
    };
  } catch (error) {
    return { status: "error", message: actionError(error) };
  }
}
