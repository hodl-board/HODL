"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import type { SensitiveActionState } from "@/modules/auth/sensitive-action-state";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { verifySensitiveActionMfa } from "@/modules/auth/services/sensitive-action-mfa";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const brokerSchema = z.enum(["FIRSTRADE", "SCHWAB"]);

function jsonObject(
  value: Prisma.JsonValue | null,
): Record<string, Prisma.JsonValue> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, Prisma.JsonValue>)
    : {};
}

export async function deleteImportedBrokerData(
  _previousState: SensitiveActionState,
  formData: FormData,
): Promise<SensitiveActionState> {
  const parsed = brokerSchema.safeParse(formData.get("broker"));
  if (!parsed.success) {
    return { status: "error", message: "Invalid imported broker data." };
  }

  try {
    const userId = await requireCurrentUserId();
    const mfa = await verifySensitiveActionMfa(userId, formData.get("mfaCode"));
    if (!mfa.ok) return { status: "error", message: mfa.message };

    const db = getDb();
    if (parsed.data === "FIRSTRADE") {
      await db.$transaction(async (tx) => {
        const connections = await tx.brokerConnection.findMany({
          where: { userId, broker: "FIRSTRADE" },
          select: { id: true },
        });
        const files = await tx.importedFile.count({
          where: { userId, broker: "FIRSTRADE" },
        });
        await tx.brokerConnection.deleteMany({
          where: { userId, broker: "FIRSTRADE" },
        });
        await tx.importedFile.deleteMany({
          where: { userId, broker: "FIRSTRADE" },
        });
        await tx.auditLog.create({
          data: {
            userId,
            action: "FIRSTRADE_IMPORTED_DATA_DELETED",
            entityType: "ImportedFile",
            metadata: { connections: connections.length, files },
          },
        });
      });
    } else {
      await db.$transaction(async (tx) => {
        const connection = await tx.brokerConnection.findUnique({
          where: {
            userId_broker_displayName: {
              userId,
              broker: "SCHWAB",
              displayName: "Charles Schwab",
            },
          },
        });
        const csvAccounts = connection
          ? await tx.investmentAccount.findMany({
              where: {
                brokerConnectionId: connection.id,
                externalId: { startsWith: "schwab:csv:" },
              },
              select: { id: true },
            })
          : [];
        const files = await tx.importedFile.count({
          where: {
            userId,
            broker: "SCHWAB",
            importType: {
              in: ["SCHWAB_POSITIONS_SNAPSHOT", "SCHWAB_ACCOUNT_HISTORY"],
            },
          },
        });
        if (csvAccounts.length > 0) {
          await tx.investmentAccount.deleteMany({
            where: { id: { in: csvAccounts.map((account) => account.id) } },
          });
        }
        await tx.importedFile.deleteMany({
          where: {
            userId,
            broker: "SCHWAB",
            importType: {
              in: ["SCHWAB_POSITIONS_SNAPSHOT", "SCHWAB_ACCOUNT_HISTORY"],
            },
          },
        });
        if (connection?.encryptedCredentials) {
          const nextCursor = jsonObject(connection.syncCursor);
          delete nextCursor.csvPositions;
          delete nextCursor.csvTransactions;
          await tx.brokerConnection.update({
            where: { id: connection.id },
            data: {
              syncCursor:
                Object.keys(nextCursor).length > 0
                  ? nextCursor
                  : Prisma.JsonNull,
            },
          });
        } else if (connection) {
          await tx.brokerConnection.delete({ where: { id: connection.id } });
        }
        await tx.auditLog.create({
          data: {
            userId,
            action: "SCHWAB_IMPORTED_DATA_DELETED",
            entityType: "ImportedFile",
            entityId: connection?.id,
            metadata: { accounts: csvAccounts.length, files },
          },
        });
      });
    }

    await captureCurrentPortfolioSnapshots(userId).catch(() => undefined);
    revalidatePath("/", "layout");
    return {
      status: "success",
      message:
        parsed.data === "FIRSTRADE"
          ? "Firstrade imported data was deleted."
          : "Schwab imported data was deleted.",
    };
  } catch {
    return {
      status: "error",
      message: "Imported portfolio data could not be deleted.",
    };
  }
}
