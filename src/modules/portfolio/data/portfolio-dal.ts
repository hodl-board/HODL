import "server-only";

import type {
  AssetType as DatabaseAssetType,
  ConnectionStatus as DatabaseConnectionStatus,
  Prisma,
  TransactionType as DatabaseTransactionType,
} from "@prisma/client";
import { getDb } from "@/lib/db";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { convertCurrencyAmount } from "@/modules/currency/services/currency-rates";
import { getLatestCurrencyRates } from "@/modules/currency/services/latest-currency-rates";
import type {
  AllocationSlice,
  BrokerConnectionSummary,
  PortfolioHistoryPoint,
  PortfolioHolding,
  PortfolioTransaction,
} from "@/modules/portfolio/types";
import type { BrokerType } from "@prisma/client";
import { isHoldingVisible } from "@/modules/portfolio/services/holding-visibility";
import { calculateDailyGainAmount } from "@/modules/portfolio/services/performance";
import { buildConsolidatedPortfolioHistory } from "@/modules/portfolio/services/portfolio-history";
import {
  TRANSACTION_PAGE_SIZE,
  type TransactionBrokerFilter,
  type TransactionSort,
  type TransactionTypeFilter,
} from "@/modules/portfolio/services/transaction-query";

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
  broker: "Binance" | "OKX" | "Coinbase" | "Schwab" | "Firstrade",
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

function brokerName(broker: BrokerType) {
  if (broker === "BINANCE") return "Binance" as const;
  if (broker === "OKX") return "OKX" as const;
  if (broker === "COINBASE") return "Coinbase" as const;
  if (broker === "SCHWAB") return "Schwab" as const;
  return "Firstrade" as const;
}

function databaseBroker(broker: Exclude<TransactionBrokerFilter, "all">) {
  if (broker === "Binance") return "BINANCE" as const;
  if (broker === "OKX") return "OKX" as const;
  if (broker === "Coinbase") return "COINBASE" as const;
  if (broker === "Schwab") return "SCHWAB" as const;
  return "FIRSTRADE" as const;
}

function transactionType(
  type: DatabaseTransactionType,
): PortfolioTransaction["type"] {
  if (type === "BUY") return "Buy";
  if (type === "SELL") return "Sell";
  if (type === "DEPOSIT") return "Deposit";
  if (type === "WITHDRAWAL") return "Withdrawal";
  if (type === "STAKING_REWARD") return "Staking reward";
  if (type === "DIVIDEND") return "Dividend";
  return "Other";
}

function databaseTransactionTypes(
  type: Exclude<TransactionTypeFilter, "all">,
): DatabaseTransactionType[] {
  if (type === "Buy") return ["BUY"];
  if (type === "Sell") return ["SELL"];
  if (type === "Deposit") return ["DEPOSIT"];
  if (type === "Withdrawal") return ["WITHDRAWAL"];
  if (type === "Staking reward") return ["STAKING_REWARD"];
  if (type === "Dividend") return ["DIVIDEND"];
  return ["INTEREST", "FEE", "TRANSFER"];
}

interface TransactionPageInput {
  page: number;
  search: string;
  broker: TransactionBrokerFilter;
  type: TransactionTypeFilter;
  sort?: TransactionSort;
}

export async function getTransactionPage({ ...input }: TransactionPageInput) {
  const userId = await requireCurrentUserId();
  return getTransactionPageForUser(userId, input);
}

export async function getTransactionPageForUser(
  userId: string,
  {
    page: requestedPage,
    search,
    broker,
    type,
    sort = "date-desc",
  }: TransactionPageInput,
) {
  const db = getDb();
  const where: Prisma.TransactionWhereInput = {
    account: {
      userId,
      ...(broker === "all"
        ? {}
        : { brokerConnection: { broker: databaseBroker(broker) } }),
    },
    ...(type === "all" ? {} : { type: { in: databaseTransactionTypes(type) } }),
    ...(search
      ? {
          OR: [
            { asset: { symbol: { contains: search, mode: "insensitive" } } },
            { asset: { name: { contains: search, mode: "insensitive" } } },
            { description: { contains: search, mode: "insensitive" } },
            { account: { name: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, preferences, rates] = await Promise.all([
    db.transaction.count({ where }),
    db.user.findUnique({
      where: { id: userId },
      select: { baseCurrency: true },
    }),
    getLatestCurrencyRates(),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / TRANSACTION_PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const baseCurrency = preferences?.baseCurrency ?? "USD";
  const orderBy: Prisma.TransactionOrderByWithRelationInput[] =
    sort === "date-asc"
      ? [{ occurredAt: "asc" }, { id: "asc" }]
      : sort === "amount-desc"
        ? [{ grossAmount: "desc" }, { occurredAt: "desc" }, { id: "desc" }]
        : sort === "amount-asc"
          ? [{ grossAmount: "asc" }, { occurredAt: "desc" }, { id: "desc" }]
          : [{ occurredAt: "desc" }, { id: "desc" }];
  const transactions = await db.transaction.findMany({
    where,
    include: {
      asset: true,
      account: { include: { brokerConnection: true } },
    },
    orderBy,
    skip: (page - 1) * TRANSACTION_PAGE_SIZE,
    take: TRANSACTION_PAGE_SIZE,
  });

  return {
    page,
    total,
    totalPages,
    transactions: transactions.map((transaction): PortfolioTransaction => ({
      id: transaction.id,
      symbol: transaction.asset?.symbol || transaction.currency,
      name: transaction.asset?.name || transaction.description || "Transaction",
      type: transactionType(transaction.type),
      amount: convertCurrencyAmount(
        Number(transaction.grossAmount),
        transaction.currency,
        baseCurrency,
        rates,
      ),
      quantity:
        transaction.quantity === null ? null : Number(transaction.quantity),
      currency: baseCurrency,
      broker: brokerName(transaction.account.brokerConnection.broker),
      occurredAt: transaction.occurredAt.toISOString(),
    })),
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

function portfolioAssetType(
  type: DatabaseAssetType,
): PortfolioHolding["assetType"] {
  if (type === "CASH") return "Cash";
  if (type === "CRYPTO") return "Crypto";
  if (type === "ETF") return "ETF";
  return "Stock";
}

export async function getPortfolioData() {
  const userId = await requireCurrentUserId();
  return getPortfolioDataForUser(userId);
}

export async function getPortfolioDataForUser(userId: string) {
  const db = getDb();
  const [accounts, transactions, connections, snapshots, preferences, rates] =
    await Promise.all([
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
      db.user.findUnique({
        where: { id: userId },
        select: { baseCurrency: true, hideSmallBalances: true },
      }),
      getLatestCurrencyRates(),
    ]);

  const baseCurrency = preferences?.baseCurrency ?? "USD";
  const convert = (
    amount: number,
    from: PortfolioHolding["currency"],
    to: PortfolioHolding["currency"] = baseCurrency,
  ) => convertCurrencyAmount(amount, from, to, rates);

  const holdingRows = accounts.flatMap((account) =>
    account.holdings.map((holding) => ({
      marketValueUsd: convert(
        Number(holding.marketValue),
        holding.currency,
        "USD",
      ),
      holding: {
        id: holding.id,
        symbol: holding.asset.symbol,
        name: holding.asset.name,
        assetType: portfolioAssetType(holding.asset.type),
        quantity: Number(holding.quantity),
        averageCost:
          holding.averageCost === null
            ? null
            : convert(Number(holding.averageCost), holding.currency),
        marketPrice: convert(Number(holding.marketPrice), holding.currency),
        marketValue: convert(Number(holding.marketValue), holding.currency),
        unrealizedGain:
          holding.unrealizedGain === null
            ? null
            : convert(Number(holding.unrealizedGain), holding.currency),
        dailyChange: Number(holding.dailyChange),
        broker: brokerName(account.brokerConnection.broker),
        account: account.name,
        currency: baseCurrency,
        lastUpdated: holding.sourceUpdatedAt.toISOString(),
      } satisfies PortfolioHolding,
    })),
  );
  // Visibility preferences only hide rows. They must not change portfolio
  // totals, allocation, or performance calculations.
  const calculationHoldings = holdingRows
    .filter((row) => isHoldingVisible(row.marketValueUsd, false))
    .map((row) => row.holding);
  const holdings = holdingRows
    .filter((row) =>
      isHoldingVisible(
        row.marketValueUsd,
        preferences?.hideSmallBalances ?? false,
      ),
    )
    .map((row) => row.holding);

  const portfolioTransactions: PortfolioTransaction[] = transactions.map(
    (transaction) => ({
      id: transaction.id,
      symbol: transaction.asset?.symbol || transaction.currency,
      name: transaction.asset?.name || transaction.description || "Transaction",
      type: transactionType(transaction.type),
      amount: convert(Number(transaction.grossAmount), transaction.currency),
      quantity:
        transaction.quantity === null ? null : Number(transaction.quantity),
      currency: baseCurrency,
      broker: brokerName(transaction.account.brokerConnection.broker),
      occurredAt: transaction.occurredAt.toISOString(),
    }),
  );

  const totalValue = calculationHoldings.reduce(
    (sum, holding) => sum + holding.marketValue,
    0,
  );
  const dailyGain = calculationHoldings.reduce(
    (sum, holding) =>
      sum + calculateDailyGainAmount(holding.marketValue, holding.dailyChange),
    0,
  );
  const unrealizedGain = calculationHoldings.reduce(
    (sum, holding) => sum + (holding.unrealizedGain ?? 0),
    0,
  );
  const byAsset = new Map<string, number>();
  const byBroker = new Map<string, number>();
  for (const holding of calculationHoldings) {
    byAsset.set(
      holding.assetType,
      (byAsset.get(holding.assetType) ?? 0) + holding.marketValue,
    );
    byBroker.set(
      holding.broker,
      (byBroker.get(holding.broker) ?? 0) + holding.marketValue,
    );
  }

  const history: PortfolioHistoryPoint[] = buildConsolidatedPortfolioHistory(
    snapshots.map((snapshot) => ({
      accountId: snapshot.accountId,
      capturedAt: snapshot.capturedAt,
      value: convert(Number(snapshot.totalValue), snapshot.currency),
    })),
    totalValue,
    new Date(),
    accounts.map((account) => account.id),
  );
  const lastSyncAt =
    connections
      .map((connection) => connection.lastSuccessfulSyncAt)
      .filter((date): date is Date => Boolean(date))
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;

  return {
    baseCurrency,
    exchangeRates: {
      asOf: rates.asOf,
      source: rates.source,
    },
    summary: {
      totalValue,
      dailyGain,
      unrealizedGain,
    },
    holdings,
    calculationHoldings,
    transactions: portfolioTransactions,
    history,
    assetAllocation: allocation(byAsset),
    brokerAllocation: allocation(byBroker),
    connections: connections.map((connection) =>
      connectionSummary(
        brokerName(connection.broker),
        connection.status,
        connection.lastSuccessfulSyncAt,
      ),
    ),
    accounts: accounts.map((account) => ({
      id: account.id,
      name: account.name,
      broker: brokerName(account.brokerConnection.broker),
      type: account.accountType,
      value: account.holdings
        .filter((holding) =>
          isHoldingVisible(
            convert(Number(holding.marketValue), holding.currency, "USD"),
            preferences?.hideSmallBalances ?? false,
          ),
        )
        .reduce(
          (sum, holding) =>
            sum + convert(Number(holding.marketValue), holding.currency),
          0,
        ),
      currency: baseCurrency,
    })),
    lastSyncAt,
    lastSyncLabel: relativeTime(lastSyncAt),
  };
}

export async function getLivePortfolioHoldingPrices() {
  const userId = await requireCurrentUserId();
  const db = getDb();
  const [preferences, holdings, rates] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { baseCurrency: true },
    }),
    db.holding.findMany({
      where: { account: { userId, isActive: true } },
      select: {
        id: true,
        marketPrice: true,
        marketValue: true,
        unrealizedGain: true,
        dailyChange: true,
        currency: true,
        sourceUpdatedAt: true,
      },
    }),
    getLatestCurrencyRates(),
  ]);
  const baseCurrency = preferences?.baseCurrency ?? "USD";

  return {
    asOf: new Date().toISOString(),
    holdings: holdings.map((holding) => ({
      id: holding.id,
      marketPrice: convertCurrencyAmount(
        Number(holding.marketPrice),
        holding.currency,
        baseCurrency,
        rates,
      ),
      marketValue: convertCurrencyAmount(
        Number(holding.marketValue),
        holding.currency,
        baseCurrency,
        rates,
      ),
      unrealizedGain:
        holding.unrealizedGain === null
          ? null
          : convertCurrencyAmount(
              Number(holding.unrealizedGain),
              holding.currency,
              baseCurrency,
              rates,
            ),
      dailyChange: Number(holding.dailyChange),
      lastUpdated: holding.sourceUpdatedAt.toISOString(),
    })),
  };
}

export async function getBinanceConnection() {
  const userId = await requireCurrentUserId();
  return getBinanceConnectionForUser(userId);
}

export async function getBinanceConnectionForUser(userId: string) {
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

export async function getOkxConnection() {
  const userId = await requireCurrentUserId();
  return getOkxConnectionForUser(userId);
}

export async function getOkxConnectionForUser(userId: string) {
  const connection = await getDb().brokerConnection.findFirst({
    where: { userId, broker: "OKX" },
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

export async function getCoinbaseConnection() {
  const userId = await requireCurrentUserId();
  return getCoinbaseConnectionForUser(userId);
}

export async function getCoinbaseConnectionForUser(userId: string) {
  const connection = await getDb().brokerConnection.findFirst({
    where: { userId, broker: "COINBASE" },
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
  return getSchwabConnectionForUser(userId);
}

export async function getSchwabConnectionForUser(userId: string) {
  const db = getDb();
  const [connection, importedFiles] = await Promise.all([
    db.brokerConnection.findUnique({
      where: {
        userId_broker_displayName: {
          userId,
          broker: "SCHWAB",
          displayName: "Charles Schwab",
        },
      },
      include: {
        accounts: {
          where: { externalId: { startsWith: "schwab:csv:" } },
          select: { id: true },
        },
      },
    }),
    db.importedFile.findMany({
      where: {
        userId,
        broker: "SCHWAB",
        importType: {
          in: ["SCHWAB_POSITIONS_SNAPSHOT", "SCHWAB_ACCOUNT_HISTORY"],
        },
        status: "IMPORTED",
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);
  if (!connection) return null;

  const positionFiles = importedFiles.filter(
    (file) => file.importType === "SCHWAB_POSITIONS_SNAPSHOT",
  );
  const transactionFiles = importedFiles.filter(
    (file) => file.importType === "SCHWAB_ACCOUNT_HISTORY",
  );
  const latestPositions = positionFiles[0];
  const latestTransactions = transactionFiles[0];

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
    csvImported: importedFiles.length > 0,
    csvPositionsImported: positionFiles.length > 0,
    csvTransactionsImported: transactionFiles.length > 0,
    csvAccountCount: connection.accounts.length,
    csvLastSync: relativeTime(latestPositions?.updatedAt ?? null),
    csvLastFileName: latestPositions?.fileName ?? null,
    csvRows: positionFiles.reduce((sum, file) => sum + file.validRows, 0),
    csvTransactionsLastSync: relativeTime(
      latestTransactions?.updatedAt ?? null,
    ),
    csvTransactionsLastFileName: latestTransactions?.fileName ?? null,
    csvTransactionRows: transactionFiles.reduce(
      (sum, file) => sum + file.validRows,
      0,
    ),
  };
}

export async function getFirstradeConnection() {
  const userId = await requireCurrentUserId();
  return getFirstradeConnectionForUser(userId);
}

export async function getFirstradeConnectionForUser(userId: string) {
  const db = getDb();
  const [connections, importedFiles] = await Promise.all([
    db.brokerConnection.findMany({
      where: { userId, broker: "FIRSTRADE" },
      include: { accounts: true },
      orderBy: { lastSuccessfulSyncAt: "desc" },
    }),
    db.importedFile.findMany({
      where: { userId, broker: "FIRSTRADE", status: "IMPORTED" },
      orderBy: { updatedAt: "desc" },
    }),
  ]);
  if (connections.length === 0) return null;

  const latest = connections[0];
  if (!latest) return null;
  const cursor =
    latest.syncCursor &&
    typeof latest.syncCursor === "object" &&
    !Array.isArray(latest.syncCursor)
      ? (latest.syncCursor as Record<string, unknown>)
      : {};

  return {
    connected: connections.some(
      (connection) => connection.status === "CONNECTED",
    ),
    accountCount: connections.reduce(
      (count, connection) => count + connection.accounts.length,
      0,
    ),
    lastSync: relativeTime(latest.lastSuccessfulSyncAt),
    lastFileName:
      typeof cursor.lastFileName === "string" ? cursor.lastFileName : null,
    importedRows: importedFiles.reduce((sum, file) => sum + file.validRows, 0),
    lastError: latest.lastError,
  };
}
