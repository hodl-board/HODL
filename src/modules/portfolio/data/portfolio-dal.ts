import "server-only";

import type { ConnectionStatus as DatabaseConnectionStatus } from "@prisma/client";
import { getDb } from "@/lib/db";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import type {
  AllocationSlice,
  BrokerConnectionSummary,
  PortfolioHistoryPoint,
  PortfolioHolding,
  PortfolioTransaction,
} from "@/modules/portfolio/types";

const colors = [
  "#f59e0b",
  "#6366f1",
  "#38bdf8",
  "#34d399",
  "#f472b6",
  "#a78bfa",
  "#fb7185",
];

function relativeTime(date: Date | null): string {
  if (!date) return "Never synchronized";
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(seconds) < 60) return formatter.format(seconds, "second");
  const minutes = Math.round(seconds / 60);
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  return formatter.format(Math.round(hours / 24), "day");
}

function connectionSummary(
  broker: "Binance" | "Schwab" | "Firstrade",
  status: DatabaseConnectionStatus,
  lastSync: Date | null,
): BrokerConnectionSummary {
  return {
    broker,
    connected: status === "CONNECTED",
    status:
      status === "CONNECTED"
        ? "Healthy"
        : status === "ERROR"
          ? "Needs attention"
          : "Disconnected",
    lastSync: relativeTime(lastSync),
  };
}

function allocation(values: Map<string, number>): AllocationSlice[] {
  return [...values.entries()]
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], index) => ({
      name,
      value,
      color: colors[index % colors.length] || "#94a3b8",
    }));
}

export async function getPortfolioData() {
  const userId = await requireCurrentUserId();
  const db = getDb();
  const [accounts, transactions, connections, snapshots] = await Promise.all([
    db.investmentAccount.findMany({
      where: { userId, isActive: true },
      include: {
        brokerConnection: true,
        holdings: { include: { asset: true } },
      },
      orderBy: { name: "asc" },
    }),
    db.transaction.findMany({
      where: { account: { userId } },
      include: {
        asset: true,
        account: { include: { brokerConnection: true } },
      },
      orderBy: { occurredAt: "desc" },
      take: 500,
    }),
    db.brokerConnection.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
    }),
    db.portfolioSnapshot.findMany({
      where: { userId },
      orderBy: { capturedAt: "asc" },
    }),
  ]);

  const holdings: PortfolioHolding[] = accounts.flatMap((account) =>
    account.holdings.map((holding) => ({
      id: holding.id,
      symbol: holding.asset.symbol,
      name: holding.asset.name,
      assetType:
        holding.asset.type === "CASH" ? ("Cash" as const) : ("Crypto" as const),
      quantity: Number(holding.quantity),
      averageCost:
        holding.averageCost === null ? null : Number(holding.averageCost),
      marketPrice: Number(holding.marketPrice),
      marketValue: Number(holding.marketValue),
      unrealizedGain:
        holding.unrealizedGain === null ? null : Number(holding.unrealizedGain),
      dailyChange: Number(holding.dailyChange),
      broker:
        account.brokerConnection.broker === "BINANCE"
          ? ("Binance" as const)
          : account.brokerConnection.broker === "SCHWAB"
            ? ("Schwab" as const)
            : ("Firstrade" as const),
      account: account.name,
      currency: holding.currency,
      lastUpdated: holding.sourceUpdatedAt.toISOString(),
    })),
  );

  const portfolioTransactions: PortfolioTransaction[] = transactions.map(
    (transaction) => ({
      id: transaction.id,
      symbol: transaction.asset?.symbol || transaction.currency,
      name: transaction.asset?.name || transaction.description || "Transaction",
      type:
        transaction.type === "BUY"
          ? "Buy"
          : transaction.type === "SELL"
            ? "Sell"
            : transaction.type === "DEPOSIT"
              ? "Deposit"
              : transaction.type === "WITHDRAWAL"
                ? "Withdrawal"
                : transaction.type === "STAKING_REWARD"
                  ? "Staking reward"
                  : transaction.type === "DIVIDEND"
                    ? "Dividend"
                    : "Other",
      amount: Number(transaction.grossAmount),
      quantity:
        transaction.quantity === null ? null : Number(transaction.quantity),
      currency: transaction.currency,
      broker:
        transaction.account.brokerConnection.broker === "BINANCE"
          ? "Binance"
          : transaction.account.brokerConnection.broker === "SCHWAB"
            ? "Schwab"
            : "Firstrade",
      occurredAt: transaction.occurredAt.toISOString(),
    }),
  );

  const totalValue = holdings.reduce(
    (sum, holding) => sum + holding.marketValue,
    0,
  );
  const dailyGain = holdings.reduce((sum, holding) => {
    if (holding.dailyChange <= -1) return sum;
    const previousValue = holding.marketValue / (1 + holding.dailyChange);
    return sum + holding.marketValue - previousValue;
  }, 0);
  const unrealizedGain = holdings.reduce(
    (sum, holding) => sum + (holding.unrealizedGain ?? 0),
    0,
  );

  const byAsset = new Map<string, number>();
  const byBroker = new Map<string, number>();
  for (const holding of holdings) {
    byAsset.set(
      holding.assetType,
      (byAsset.get(holding.assetType) ?? 0) + holding.marketValue,
    );
    byBroker.set(
      holding.broker,
      (byBroker.get(holding.broker) ?? 0) + holding.marketValue,
    );
  }

  const historyByDate = new Map<string, Map<string, number>>();
  for (const snapshot of snapshots) {
    const date = snapshot.capturedAt.toISOString().slice(0, 10);
    const accountsOnDate = historyByDate.get(date) ?? new Map<string, number>();
    accountsOnDate.set(
      snapshot.accountId || "portfolio",
      Number(snapshot.totalValue),
    );
    historyByDate.set(date, accountsOnDate);
  }
  const history: PortfolioHistoryPoint[] = [...historyByDate.entries()].map(
    ([date, accountValues]) => ({
      date: new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
      }).format(new Date(`${date}T00:00:00.000Z`)),
      value: [...accountValues.values()].reduce((sum, value) => sum + value, 0),
    }),
  );
  const lastSyncAt =
    connections
      .map((connection) => connection.lastSuccessfulSyncAt)
      .filter((date): date is Date => Boolean(date))
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

  return {
    summary: {
      totalValue,
      dailyGain,
      unrealizedGain,
      realizedGain: 0,
    },
    holdings,
    transactions: portfolioTransactions,
    history,
    assetAllocation: allocation(byAsset),
    brokerAllocation: allocation(byBroker),
    connections: connections.map((connection) =>
      connectionSummary(
        connection.broker === "BINANCE"
          ? "Binance"
          : connection.broker === "SCHWAB"
            ? "Schwab"
            : "Firstrade",
        connection.status,
        connection.lastSuccessfulSyncAt,
      ),
    ),
    accounts: accounts.map((account) => ({
      id: account.id,
      name: account.name,
      broker:
        account.brokerConnection.broker === "BINANCE"
          ? "Binance"
          : account.brokerConnection.broker === "SCHWAB"
            ? "Schwab"
            : "Firstrade",
      type: account.accountType,
      value: account.holdings.reduce(
        (sum, holding) => sum + Number(holding.marketValue),
        0,
      ),
      currency: account.currency,
    })),
    lastSyncAt,
    lastSyncLabel: relativeTime(lastSyncAt),
  };
}

export async function getBinanceConnection() {
  const userId = await requireCurrentUserId();
  const connection = await getDb().brokerConnection.findFirst({
    where: { userId, broker: "BINANCE" },
    orderBy: { createdAt: "desc" },
  });
  if (!connection) return null;

  const permissions =
    connection.permissions &&
    typeof connection.permissions === "object" &&
    !Array.isArray(connection.permissions)
      ? (connection.permissions as Record<string, unknown>)
      : {};

  return {
    id: connection.id,
    status: connection.status,
    connected: connection.status === "CONNECTED",
    credentialsSaved: connection.encryptedCredentials !== null,
    lastSync: relativeTime(connection.lastSuccessfulSyncAt),
    lastError: connection.lastError,
    readOnly:
      permissions.read === true &&
      permissions.trade !== true &&
      permissions.withdraw !== true,
    ipRestricted: permissions.ipRestricted === true,
  };
}

export async function getSchwabConnection() {
  const userId = await requireCurrentUserId();
  const connection = await getDb().brokerConnection.findFirst({
    where: { userId, broker: "SCHWAB" },
    orderBy: { createdAt: "desc" },
  });
  if (!connection) return null;

  return {
    authorized: connection.encryptedCredentials !== null,
    status: connection.status,
    lastError: connection.lastError,
    tokenExpiresAt: connection.tokenExpiresAt
      ? connection.tokenExpiresAt.toLocaleString("en-US", {
          dateStyle: "medium",
          timeStyle: "short",
        })
      : "Not available",
  };
}
