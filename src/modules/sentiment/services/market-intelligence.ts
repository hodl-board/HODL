import "server-only";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import {
  buildMarketIntelligenceSnapshot,
  fetchMarketauxNews,
  type StoredNewsArticle,
} from "@/modules/sentiment/providers/marketaux-provider";
import type { MarketIntelligenceSnapshot } from "@/modules/sentiment/types";

type NewsCategory = "stock" | "crypto";

const globalProvider = "MARKETAUX_NEWS";
const categoryProviders: Record<NewsCategory, string> = {
  stock: "MARKETAUX_NEWS_STOCK",
  crypto: "MARKETAUX_NEWS_CRYPTO",
};
const refreshIntervalMs = 20 * 60 * 1000;
const lockTtlMs = 60 * 1000;
const maxTrackedSymbols = 30;

function unavailableSnapshot(sourceLabel: string): MarketIntelligenceSnapshot {
  return {
    source: "unavailable",
    sourceLabel,
    updatedAt: new Date().toISOString(),
    marketScore: 0,
    marketLabel: "No live data",
    summary: "Live market intelligence is currently unavailable.",
    totalReports: 0,
    attentionCount: 0,
    portfolioLinks: 0,
    items: [],
    watchlist: [],
  };
}

function normalizeSymbol(symbol: string) {
  return symbol.trim().toUpperCase();
}

function toMarketauxSymbol(symbol: string, assetType?: string) {
  const normalized = normalizeSymbol(symbol);
  if (!normalized) return null;
  if (assetType?.toLowerCase() === "crypto" && !normalized.endsWith("USD"))
    return `${normalized}USD`;
  return normalized;
}

async function loadGlobalSymbols(category: NewsCategory) {
  const holdings = await getDb().holding.findMany({
    where: {
      quantity: { gt: 0 },
      account: { isActive: true },
      asset:
        category === "crypto"
          ? { type: "CRYPTO" }
          : { type: { in: ["STOCK", "ETF"] } },
    },
    select: {
      account: { select: { userId: true } },
      asset: { select: { symbol: true, type: true } },
    },
  });
  const holdersBySymbol = new Map<string, Set<string>>();
  for (const holding of holdings) {
    const symbol = toMarketauxSymbol(holding.asset.symbol, holding.asset.type);
    if (!symbol) continue;
    const userIds = holdersBySymbol.get(symbol) ?? new Set<string>();
    userIds.add(holding.account.userId);
    holdersBySymbol.set(symbol, userIds);
  }

  return [...holdersBySymbol]
    .sort(
      ([leftSymbol, leftUsers], [rightSymbol, rightUsers]) =>
        rightUsers.size - leftUsers.size ||
        leftSymbol.localeCompare(rightSymbol),
    )
    .map(([symbol]) => symbol)
    .slice(0, maxTrackedSymbols);
}

async function acquireRefreshLock(now: Date) {
  const db = getDb();
  await db.marketSyncState.upsert({
    where: { provider: globalProvider },
    create: { provider: globalProvider },
    update: {},
  });
  const state = await db.marketSyncState.findUnique({
    where: { provider: globalProvider },
  });
  if (
    state?.lastCompletedAt &&
    state.lastCompletedAt.getTime() > now.getTime() - refreshIntervalMs
  ) {
    return false;
  }
  const acquired = await db.marketSyncState.updateMany({
    where: {
      provider: globalProvider,
      OR: [{ lockExpiresAt: null }, { lockExpiresAt: { lte: now } }],
    },
    data: {
      lastStartedAt: now,
      lockExpiresAt: new Date(now.getTime() + lockTtlMs),
      lastError: null,
    },
  });
  return acquired.count === 1;
}

async function finishGlobalRefresh(error: string | null) {
  const completedAt = new Date();
  await getDb().marketSyncState.update({
    where: { provider: globalProvider },
    data: {
      lastCompletedAt: completedAt,
      lockExpiresAt: completedAt,
      lastError: error,
    },
  });
}

async function chooseRefreshCategory() {
  const [stockSymbols, cryptoSymbols, states] = await Promise.all([
    loadGlobalSymbols("stock"),
    loadGlobalSymbols("crypto"),
    getDb().marketSyncState.findMany({
      where: { provider: { in: Object.values(categoryProviders) } },
      select: { provider: true, lastCompletedAt: true },
    }),
  ]);
  const symbolsByCategory = { stock: stockSymbols, crypto: cryptoSymbols };
  const lastCompletedByProvider = new Map(
    states.map((state) => [
      state.provider,
      state.lastCompletedAt?.getTime() ?? 0,
    ]),
  );
  const category = (["stock", "crypto"] as const)
    .filter((candidate) => symbolsByCategory[candidate].length > 0)
    .sort(
      (left, right) =>
        (lastCompletedByProvider.get(categoryProviders[left]) ?? 0) -
        (lastCompletedByProvider.get(categoryProviders[right]) ?? 0),
    )[0];
  return category ? { category, symbols: symbolsByCategory[category] } : null;
}

async function recordCategoryRefresh(
  category: NewsCategory,
  error: string | null,
) {
  const completedAt = new Date();
  await getDb().marketSyncState.upsert({
    where: { provider: categoryProviders[category] },
    create: {
      provider: categoryProviders[category],
      lastStartedAt: completedAt,
      lastCompletedAt: completedAt,
      lockExpiresAt: completedAt,
      lastError: error,
    },
    update: {
      lastStartedAt: completedAt,
      lastCompletedAt: completedAt,
      lockExpiresAt: completedAt,
      lastError: error,
    },
  });
}

async function storeArticles(articles: StoredNewsArticle[]) {
  const db = getDb();
  await db.$transaction(async (tx) => {
    for (const article of articles) {
      const stored = await tx.marketNewsArticle.upsert({
        where: {
          provider_externalId: {
            provider: "marketaux",
            externalId: article.externalId,
          },
        },
        create: {
          provider: "marketaux",
          externalId: article.externalId,
          title: article.title,
          summary: article.summary,
          url: article.url,
          source: article.source,
          publishedAt: new Date(article.publishedAt),
          similarSourceCount: article.similarSourceCount,
        },
        update: {
          title: article.title,
          summary: article.summary,
          url: article.url,
          source: article.source,
          publishedAt: new Date(article.publishedAt),
          similarSourceCount: article.similarSourceCount,
        },
        select: { id: true },
      });
      await tx.marketNewsEntity.deleteMany({ where: { articleId: stored.id } });
      await tx.marketNewsEntity.createMany({
        data: article.entities.map((entity) => ({
          articleId: stored.id,
          symbol: entity.symbol,
          providerSymbol: entity.providerSymbol,
          name: entity.name,
          assetType: entity.assetType === "crypto" ? "CRYPTO" : "STOCK",
          industry: entity.industry,
          sentimentScore: entity.sentimentScore,
          matchScore: entity.matchScore,
        })),
      });
    }
  });
}

async function refreshGlobalNews() {
  const env = getServerEnv();
  if (!env.MARKETAUX_API_TOKEN) return;
  const now = new Date();
  if (!(await acquireRefreshLock(now))) return;

  let errorMessage: string | null = null;
  let selectedCategory: NewsCategory | null = null;
  try {
    const selection = await chooseRefreshCategory();
    if (!selection) return;
    selectedCategory = selection.category;
    const batch = await fetchMarketauxNews({
      apiToken: env.MARKETAUX_API_TOKEN,
      apiBaseUrl: env.MARKETAUX_API_BASE_URL,
      symbols: selection.symbols,
      entityTypes:
        selection.category === "crypto"
          ? ["cryptocurrency"]
          : ["equity", "etf"],
      now,
    });
    await storeArticles(batch.articles);
  } catch (error) {
    errorMessage =
      error instanceof Error ? error.message.slice(0, 500) : "Refresh failed";
    console.error("Global market intelligence refresh failed", error);
  } finally {
    if (selectedCategory)
      await recordCategoryRefresh(selectedCategory, errorMessage);
    await finishGlobalRefresh(errorMessage);
  }
}

async function loadStoredArticles(): Promise<StoredNewsArticle[]> {
  const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const articles = await getDb().marketNewsArticle.findMany({
    where: { provider: "marketaux", publishedAt: { gte: cutoff } },
    include: { entities: true },
    orderBy: { publishedAt: "desc" },
    take: 100,
  });
  return articles.map((article) => ({
    externalId: article.externalId,
    title: article.title,
    summary: article.summary,
    url: article.url,
    source: article.source,
    publishedAt: article.publishedAt.toISOString(),
    similarSourceCount: article.similarSourceCount,
    entities: article.entities.map((entity) => ({
      symbol: entity.symbol,
      providerSymbol: entity.providerSymbol,
      name: entity.name,
      assetType: entity.assetType === "CRYPTO" ? "crypto" : "stock",
      industry: entity.industry,
      matchScore: entity.matchScore,
      sentimentScore: entity.sentimentScore,
    })),
  }));
}

export async function getMarketIntelligence(
  holdings: Array<{ symbol: string; assetType?: string }> = [],
): Promise<MarketIntelligenceSnapshot> {
  const env = getServerEnv();
  if (!env.MARKETAUX_API_TOKEN)
    return unavailableSnapshot("Live source not configured");

  try {
    await refreshGlobalNews();
    const articles = await loadStoredArticles();
    if (articles.length === 0)
      return unavailableSnapshot("No live articles received yet");
    const portfolioSymbols = holdings.flatMap((holding) => {
      const normalized = normalizeSymbol(holding.symbol);
      if (!normalized) return [];
      if (holding.assetType?.toLowerCase() === "crypto") {
        return [
          normalized.endsWith("USD") ? normalized.slice(0, -3) : normalized,
        ];
      }
      return [normalized];
    });
    const newestArticle = articles.reduce((newest, article) =>
      Date.parse(article.publishedAt) > Date.parse(newest.publishedAt)
        ? article
        : newest,
    );
    return buildMarketIntelligenceSnapshot(articles, {
      portfolioSymbols,
      onlyPortfolioLinked: true,
      updatedAt: new Date(newestArticle.publishedAt),
    });
  } catch (error) {
    console.error("Market intelligence read failed", error);
    return unavailableSnapshot("Live source temporarily unavailable");
  }
}
