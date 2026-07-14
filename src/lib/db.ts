import "server-only";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
let lazyPrisma: PrismaClient | undefined;

export function getDb(): PrismaClient {
  globalForPrisma.prisma ??= new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  return globalForPrisma.prisma;
}

/**
 * Auth.js needs an adapter object during module setup. This proxy exposes the
 * Prisma shape without opening a database connection until an adapter method
 * actually reads a model delegate.
 */
export function getLazyDb(): PrismaClient {
  lazyPrisma ??= new Proxy({} as PrismaClient, {
    get(_target, property) {
      const db = getDb();
      const value: unknown = Reflect.get(db, property, db);
      return typeof value === "function" ? value.bind(db) : value;
    },
  });

  return lazyPrisma;
}
