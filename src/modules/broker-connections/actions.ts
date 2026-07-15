"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import {
  BinanceApiClient,
  BinanceApiError,
} from "@/modules/broker-connections/clients/binance-api-client";
import type { BinanceActionState } from "@/modules/broker-connections/connection-action-state";
import { sealBinanceCredentials } from "@/modules/broker-connections/services/binance-credentials";
import { syncBinanceConnection } from "@/modules/broker-connections/services/binance-sync";

const connectSchema = z.object({
  apiKey: z.string().trim().min(16).max(255),
  secretKey: z.string().trim().min(16).max(255),
});

const connectionIdSchema = z.string().cuid();

class BinanceConfigurationError extends Error {}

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
  if (error instanceof BinanceConfigurationError) return error.message;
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
        in: ["BINANCE_CONNECTION_CREATED", "BINANCE_CONNECTION_FAILED"],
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

  try {
    const client = new BinanceApiClient(
      parsed.data,
      getServerEnv().BINANCE_API_BASE_URL,
    );
    const [account, permissions] = await Promise.all([
      client.getAccount(),
      client.getApiRestrictions(),
    ]);
    if (!permissions.enableReading) {
      throw new BinanceConfigurationError(
        "Enable read access for this Binance API key.",
      );
    }
    if (
      permissions.enableSpotAndMarginTrading ||
      permissions.enableWithdrawals
    ) {
      throw new BinanceConfigurationError(
        "For safety, disable Spot & Margin Trading and Withdrawals on this key before connecting.",
      );
    }
    if (!account.permissions.includes("SPOT")) {
      throw new BinanceConfigurationError(
        "This Binance account does not expose a Spot account.",
      );
    }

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
        permissions: {
          read: permissions.enableReading,
          trade: permissions.enableSpotAndMarginTrading,
          withdraw: permissions.enableWithdrawals,
          ipRestricted: permissions.ipRestrict,
        },
      },
      update: {
        status: "PENDING",
        encryptedCredentials: sealBinanceCredentials(parsed.data),
        syncCursor: Prisma.JsonNull,
        lastSuccessfulSyncAt: null,
        permissions: {
          read: permissions.enableReading,
          trade: permissions.enableSpotAndMarginTrading,
          withdraw: permissions.enableWithdrawals,
          ipRestricted: permissions.ipRestrict,
        },
        lastError: null,
      },
    });
    await db.auditLog.create({
      data: {
        userId,
        action: "BINANCE_CONNECTION_CREATED",
        entityType: "BrokerConnection",
        entityId: connection.id,
        metadata: { accountType: account.accountType, readOnly: true },
      },
    });

    const result = await syncBinanceConnection(userId, connection.id);
    refreshPortfolio();
    return {
      status: "success",
      message: `Binance connected: ${result.holdings} holdings and ${result.transactions} transactions synchronized.`,
    };
  } catch (error) {
    await db.auditLog.create({
      data: {
        userId,
        action: "BINANCE_CONNECTION_FAILED",
        entityType: "BrokerConnection",
        metadata: { reason: actionError(error) },
      },
    });
    return { status: "error", message: actionError(error) };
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
    refreshPortfolio();
    return {
      status: "success",
      message: `Sync complete: ${result.holdings} holdings and ${result.transactions} new or updated transactions.`,
    };
  } catch (error) {
    return { status: "error", message: actionError(error) };
  }
}

export async function disconnectBinance(formData: FormData): Promise<void> {
  const connectionId = connectionIdSchema.parse(formData.get("connectionId"));
  const userId = await requireCurrentUserId();
  const connection = await getDb().brokerConnection.findFirst({
    where: { id: connectionId, userId, broker: "BINANCE" },
    select: { id: true },
  });
  if (!connection) throw new Error("Binance connection not found.");

  await getDb().$transaction([
    getDb().brokerConnection.update({
      where: { id: connection.id },
      data: {
        status: "DISCONNECTED",
        encryptedCredentials: null,
        permissions: Prisma.JsonNull,
        lastError: null,
      },
    }),
    getDb().investmentAccount.updateMany({
      where: { brokerConnectionId: connection.id },
      data: { isActive: false },
    }),
    getDb().auditLog.create({
      data: {
        userId,
        action: "BINANCE_CONNECTION_DISCONNECTED",
        entityType: "BrokerConnection",
        entityId: connection.id,
      },
    }),
  ]);
  refreshPortfolio();
}
