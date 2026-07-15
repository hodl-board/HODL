import "server-only";

import type { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";

const API_LOG_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
let lastCleanupAt = 0;

interface ApiRequestContext {
  provider: string;
  operation: string;
  method?: string;
  userId?: string | null;
  metadata?: Prisma.InputJsonValue;
  successStatusCode?: number;
}

function errorDetails(error: unknown): {
  statusCode?: number;
  errorCode?: string;
  errorMessage: string;
} {
  if (!(error instanceof Error)) {
    return { errorMessage: "Unknown API error" };
  }
  const value = error as Error & { status?: unknown; code?: unknown };
  return {
    statusCode: typeof value.status === "number" ? value.status : undefined,
    errorCode:
      typeof value.code === "string" || typeof value.code === "number"
        ? String(value.code).slice(0, 80)
        : undefined,
    errorMessage: value.message.slice(0, 1_000),
  };
}

async function persistApiRequestLog(
  context: ApiRequestContext,
  result: {
    status: "SUCCESS" | "ERROR";
    durationMs: number;
    statusCode?: number;
    errorCode?: string;
    errorMessage?: string;
  },
): Promise<void> {
  if (process.env.NODE_ENV === "test") return;
  try {
    const db = getDb();
    await db.apiRequestLog.create({
      data: {
        userId: context.userId ?? null,
        provider: context.provider.trim().toUpperCase().slice(0, 40),
        operation: context.operation.trim().slice(0, 160),
        method: (context.method ?? "GET").trim().toUpperCase().slice(0, 12),
        status: result.status,
        statusCode: result.statusCode,
        durationMs: Math.max(0, Math.round(result.durationMs)),
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        metadata: context.metadata,
      },
    });

    const now = Date.now();
    if (now - lastCleanupAt >= CLEANUP_INTERVAL_MS) {
      lastCleanupAt = now;
      await db.apiRequestLog.deleteMany({
        where: { createdAt: { lt: new Date(now - API_LOG_RETENTION_MS) } },
      });
    }
  } catch (error) {
    console.error("API request log could not be stored", {
      provider: context.provider,
      operation: context.operation,
      error: error instanceof Error ? error.name : "UnknownError",
    });
  }
}

export async function withApiRequestLog<T>(
  context: ApiRequestContext,
  request: () => Promise<T>,
): Promise<T> {
  const startedAt = performance.now();
  try {
    const result = await request();
    await persistApiRequestLog(context, {
      status: "SUCCESS",
      statusCode: context.successStatusCode ?? 200,
      durationMs: performance.now() - startedAt,
    });
    return result;
  } catch (error) {
    await persistApiRequestLog(context, {
      status: "ERROR",
      durationMs: performance.now() - startedAt,
      ...errorDetails(error),
    });
    throw error;
  }
}
