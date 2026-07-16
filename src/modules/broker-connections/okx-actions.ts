"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import type { SensitiveActionState } from "@/modules/auth/sensitive-action-state";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { verifySensitiveActionMfa } from "@/modules/auth/services/sensitive-action-mfa";
import { OkxApiError } from "@/modules/broker-connections/clients/okx-api-client";
import type { OkxActionState } from "@/modules/broker-connections/connection-action-state";
import {
  ONLINE_SYNC_SERVER_COOLDOWN_MS,
  RUNNING_SYNC_STALE_AFTER_MS,
} from "@/modules/broker-connections/online-sync-policy";
import { sealOkxCredentials } from "@/modules/broker-connections/services/okx-credentials";
import { OkxConnectionConfigurationError } from "@/modules/broker-connections/services/okx-connection-validation";
import { syncOkxConnection } from "@/modules/broker-connections/services/okx-sync";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const connectSchema = z.object({
  apiKey: z.string().trim().min(8).max(255),
  secretKey: z.string().trim().min(8).max(255),
  passphrase: z.string().min(1).max(255),
});
const connectionIdSchema = z.string().cuid();

function actionError(error: unknown): string {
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
  if (error instanceof Error && error.message === "Unauthorized") {
    return "Your session expired. Sign in again.";
  }
  if (error instanceof z.ZodError) {
    return "The server credential encryption key is invalid. Generate a Base64-encoded 32-byte ENCRYPTION_KEY and restart HODL.";
  }
  return "The OKX request could not be completed.";
}

function refreshPortfolio(): void {
  revalidatePath("/", "layout");
}

export async function connectOkx(
  _previousState: OkxActionState,
  formData: FormData,
): Promise<OkxActionState> {
  const parsed = connectSchema.safeParse({
    apiKey: formData.get("okxCredentialA"),
    secretKey: formData.get("okxCredentialB"),
    passphrase: formData.get("okxCredentialC"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid OKX API key, Secret key, and Passphrase.",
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
      action: { in: ["OKX_CREDENTIALS_SAVED", "OKX_CONNECTION_FAILED"] },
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
    const encryptedCredentials = sealOkxCredentials(parsed.data);
    const connection = await db.brokerConnection.upsert({
      where: {
        userId_broker_displayName: {
          userId,
          broker: "OKX",
          displayName: "OKX Account",
        },
      },
      create: {
        userId,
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
        userId,
        action: "OKX_CREDENTIALS_SAVED",
        entityType: "BrokerConnection",
        entityId: connection.id,
        metadata: { encrypted: true },
      },
    });
    const result = await syncOkxConnection(userId, connection.id);
    await captureCurrentPortfolioSnapshots(userId);
    refreshPortfolio();
    return {
      status: "success",
      message: `OKX connected: ${result.holdings} holdings and ${result.transactions} transactions synchronized.`,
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
            action: "OKX_CONNECTION_FAILED",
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

export async function syncOkx(
  _previousState: OkxActionState,
  formData: FormData,
): Promise<OkxActionState> {
  const parsed = connectionIdSchema.safeParse(formData.get("connectionId"));
  if (!parsed.success)
    return { status: "error", message: "Invalid OKX connection." };
  try {
    const userId = await requireCurrentUserId();
    const result = await syncOkxConnection(userId, parsed.data);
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

export async function syncCurrentUserOkx(): Promise<void> {
  const userId = await requireCurrentUserId();
  const db = getDb();
  const connection = await db.brokerConnection.findFirst({
    where: {
      userId,
      broker: "OKX",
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
  )
    return;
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
    await syncOkxConnection(userId, connection.id);
    await captureCurrentPortfolioSnapshots(userId);
    refreshPortfolio();
  } catch {
    // The sync service records the failure and the next online interval retries.
  }
}

export async function disconnectOkx(
  _previousState: SensitiveActionState,
  formData: FormData,
): Promise<SensitiveActionState> {
  const parsed = connectionIdSchema.safeParse(formData.get("connectionId"));
  if (!parsed.success) {
    return { status: "error", message: "Invalid OKX connection." };
  }
  const deleteData = formData.get("deleteData") === "on";

  try {
    const userId = await requireCurrentUserId();
    const mfa = await verifySensitiveActionMfa(userId, formData.get("mfaCode"));
    if (!mfa.ok) return { status: "error", message: mfa.message };

    const db = getDb();
    const connection = await db.brokerConnection.findFirst({
      where: { id: parsed.data, userId, broker: "OKX" },
      select: { id: true },
    });
    if (!connection) {
      return { status: "error", message: "OKX connection not found." };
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
          action: "OKX_CONNECTION_DISCONNECTED",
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
        ? "OKX disconnected. Synchronized portfolio data was deleted."
        : "OKX disconnected. Synchronized portfolio data was retained.",
    };
  } catch (error) {
    return { status: "error", message: actionError(error) };
  }
}
