import "server-only";

import type { Prisma } from "@prisma/client";
import { getDb } from "@/lib/db";
import { ADMIN_PAGE_SIZE } from "@/modules/admin/services/admin-query";

interface AdminPageInput {
  page: number;
  search: string;
}

interface ApiLogPageInput extends AdminPageInput {
  provider: string;
  status: "all" | "error" | "success";
}

export async function getAdminUsers({ page, search }: AdminPageInput) {
  const db = getDb();
  const where: Prisma.UserWhereInput = search
    ? {
        OR: [
          { id: { contains: search, mode: "insensitive" } },
          { name: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [users, total, verified, mfaEnabled, recent] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        passwordHash: true,
        mfaEnabledAt: true,
        createdAt: true,
        authAccounts: { select: { provider: true } },
        _count: {
          select: {
            accounts: true,
            brokerConnections: true,
          },
        },
      },
    }),
    db.user.count({ where }),
    db.user.count({ where: { emailVerified: { not: null } } }),
    db.user.count({ where: { mfaEnabledAt: { not: null } } }),
    db.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
  ]);

  return {
    users,
    total,
    totalPages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    summary: { verified, mfaEnabled, recent },
  };
}

export async function getAdminApiLogs({
  page,
  search,
  provider,
  status,
}: ApiLogPageInput) {
  const db = getDb();
  const where: Prisma.ApiRequestLogWhereInput = {
    ...(provider ? { provider } : {}),
    ...(status === "error"
      ? { status: "ERROR" }
      : status === "success"
        ? { status: "SUCCESS" }
        : {}),
    ...(search
      ? {
          OR: [
            { operation: { contains: search, mode: "insensitive" } },
            { provider: { contains: search, mode: "insensitive" } },
            { errorCode: { contains: search, mode: "insensitive" } },
            { errorMessage: { contains: search, mode: "insensitive" } },
            {
              user: {
                email: { contains: search, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };
  const lastDay = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    logs,
    total,
    providers,
    allCount,
    errorCount,
    recentErrorCount,
    speed,
  ] = await Promise.all([
    db.apiRequestLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      include: { user: { select: { email: true } } },
    }),
    db.apiRequestLog.count({ where }),
    db.apiRequestLog.findMany({
      distinct: ["provider"],
      orderBy: { provider: "asc" },
      select: { provider: true },
    }),
    db.apiRequestLog.count(),
    db.apiRequestLog.count({ where: { status: "ERROR" } }),
    db.apiRequestLog.count({
      where: { status: "ERROR", createdAt: { gte: lastDay } },
    }),
    db.apiRequestLog.aggregate({ _avg: { durationMs: true } }),
  ]);

  return {
    logs,
    total,
    totalPages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    providers: providers.map(({ provider: value }) => value),
    summary: {
      allCount,
      errorCount,
      recentErrorCount,
      averageDurationMs: Math.round(speed._avg.durationMs ?? 0),
    },
  };
}
