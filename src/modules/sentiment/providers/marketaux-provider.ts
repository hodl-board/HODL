import "server-only";
import type {
  IntelligenceAssetType,
  IntelligenceItem,
  IntelligenceTone,
  MarketIntelligenceSnapshot,
} from "@/modules/sentiment/types";

interface MarketauxEntity {
  symbol?: string;
  name?: string;
  type?: string;
  industry?: string;
  match_score?: number;
  sentiment_score?: number;
}

interface MarketauxArticle {
  uuid?: string;
  title?: string;
  description?: string;
  snippet?: string;
  url?: string;
  published_at?: string;
  source?: string;
  entities?: MarketauxEntity[];
  similar?: unknown[];
}

interface MarketauxResponse {
  meta?: { found?: number; returned?: number };
  data?: MarketauxArticle[];
  error?: { code?: string; message?: string };
}

export interface MarketauxProviderOptions {
  apiToken: string;
  apiBaseUrl: string;
  symbols: string[];
  entityTypes?: string[];
  now?: Date;
  fetcher?: typeof fetch;
}

export interface StoredNewsEntity {
  symbol: string;
  providerSymbol: string;
  name: string;
  assetType: IntelligenceAssetType;
  industry: string | null;
  matchScore: number;
  sentimentScore: number;
}

export interface StoredNewsArticle {
  externalId: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
  similarSourceCount: number;
  entities: StoredNewsEntity[];
}

export interface MarketauxNewsBatch {
  found: number;
  articles: StoredNewsArticle[];
}

const cryptoSymbols = new Set([
  "BTC",
  "ETH",
  "SOL",
  "XRP",
  "ADA",
  "DOGE",
  "AVAX",
  "LINK",
]);

function cleanCryptoSymbol(symbol: string, assetType: IntelligenceAssetType) {
  const normalized = symbol.trim().toUpperCase();
  if (assetType !== "crypto") return normalized;
  return normalized.endsWith("USD") ? normalized.slice(0, -3) : normalized;
}

function assetTypeFor(entity: MarketauxEntity): IntelligenceAssetType {
  const normalized = (entity.symbol ?? "").toUpperCase();
  return entity.type === "cryptocurrency" ||
    cryptoSymbols.has(cleanCryptoSymbol(normalized, "crypto"))
    ? "crypto"
    : "stock";
}

function toneFor(score: number): IntelligenceTone {
  if (score >= 0.15) return "positive";
  if (score <= -0.15) return "negative";
  return "neutral";
}

function categoryFor(title: string, assetType: IntelligenceAssetType) {
  const normalized = title.toLowerCase();
  if (/sec|regulat|court|lawsuit|probe|investigat/.test(normalized))
    return "Regulation";
  if (/earnings|revenue|profit|guidance|forecast/.test(normalized))
    return "Earnings";
  if (/etf|inflow|outflow|fund flow/.test(normalized)) return "Fund flows";
  if (/acqui|merger|deal|takeover/.test(normalized)) return "M&A";
  if (/fed|rate|inflation|tariff|export|policy/.test(normalized))
    return "Macro";
  if (
    assetType === "crypto" &&
    /upgrade|network|protocol|fork/.test(normalized)
  )
    return "Protocol";
  return "Market news";
}

function impactFor(tone: IntelligenceTone, relevance: number) {
  const high = relevance >= 70;
  if (tone === "positive") return high ? "High positive" : "Positive";
  if (tone === "negative") return high ? "High negative" : "Negative";
  return high ? "High relevance" : "Watch";
}

function reasonFor(category: string, tone: IntelligenceTone, symbol: string) {
  const mechanism =
    category === "Regulation"
      ? "Regulatory developments can change compliance costs, market access, and risk premiums."
      : category === "Earnings"
        ? "Earnings and guidance can reset revenue, margin, and valuation expectations."
        : category === "Fund flows"
          ? "Fund flows can affect near-term demand, liquidity, and positioning."
          : category === "M&A"
            ? "Deal activity can change strategic value, execution risk, and capital structure."
            : category === "Macro"
              ? "Macro policy can change discount rates, demand expectations, and risk appetite."
              : category === "Protocol"
                ? "Protocol changes can affect network utility, security, and adoption."
                : "Company and market developments can change near-term expectations and positioning.";
  const direction =
    tone === "positive"
      ? "The current coverage leans positive"
      : tone === "negative"
        ? "The current coverage leans negative"
        : "The current coverage is broadly neutral";
  return `${mechanism} ${direction} for ${symbol}, but this is a news signal rather than a price forecast.`;
}

function ageFor(publishedAt: string, now: Date) {
  const elapsedMinutes = Math.max(
    0,
    Math.floor((now.getTime() - new Date(publishedAt).getTime()) / 60_000),
  );
  if (elapsedMinutes < 60) return `${elapsedMinutes} min`;
  const hours = Math.floor(elapsedMinutes / 60);
  if (hours < 24) return `${hours} hr`;
  return `${Math.floor(hours / 24)} d`;
}

function marketauxDateTime(date: Date) {
  return date.toISOString().slice(0, 19);
}

function normalizeArticle(article: MarketauxArticle): StoredNewsArticle | null {
  if (!article.uuid || !article.title || !article.published_at) return null;
  const entities = (article.entities ?? []).flatMap((entity) => {
    if (!entity.symbol) return [];
    const assetType = assetTypeFor(entity);
    const providerSymbol = entity.symbol.trim().toUpperCase();
    const symbol = cleanCryptoSymbol(providerSymbol, assetType);
    if (!symbol) return [];
    return [
      {
        symbol,
        providerSymbol,
        name: entity.name ?? symbol,
        assetType,
        industry: entity.industry ?? null,
        matchScore: entity.match_score ?? 0,
        sentimentScore: entity.sentiment_score ?? 0,
      },
    ];
  });
  if (entities.length === 0) return null;

  return {
    externalId: article.uuid,
    title: article.title,
    summary:
      article.description || article.snippet || "Open the source for details.",
    url: article.url ?? "#",
    source: article.source ?? "Unknown source",
    publishedAt: article.published_at,
    similarSourceCount: article.similar?.length ?? 0,
    entities,
  };
}

function marketLabelFor(score: number) {
  if (score >= 65) return "Constructive";
  if (score <= 35) return "Defensive";
  return "Balanced";
}

function summaryFor(items: IntelligenceItem[]) {
  if (items.length === 0)
    return "No recent live coverage matched your current holdings.";
  const positive = items.filter((item) => item.tone === "positive").length;
  const negative = items.filter((item) => item.tone === "negative").length;
  if (positive > negative)
    return "Recent coverage is leaning positive, with isolated risks that still deserve attention.";
  if (negative > positive)
    return "Risk-sensitive coverage is dominating the latest cycle across tracked assets.";
  return "Recent coverage is balanced; asset-specific developments matter more than the broad tone.";
}

export function buildMarketIntelligenceSnapshot(
  articles: StoredNewsArticle[],
  options: {
    now?: Date;
    portfolioSymbols?: Iterable<string>;
    onlyPortfolioLinked?: boolean;
    totalReports?: number;
    updatedAt?: Date;
  } = {},
): MarketIntelligenceSnapshot {
  const now = options.now ?? new Date();
  const portfolioSymbols = new Set(
    [...(options.portfolioSymbols ?? [])].map((symbol) =>
      symbol.trim().toUpperCase(),
    ),
  );
  const mapped = articles.flatMap((article) => {
    const portfolioLinked = article.entities.some((candidate) =>
      portfolioSymbols.has(candidate.symbol),
    );
    if (options.onlyPortfolioLinked && !portfolioLinked) return [];
    const rankedEntities = [...article.entities].sort((left, right) => {
      const leftOwned = portfolioSymbols.has(left.symbol) ? 1 : 0;
      const rightOwned = portfolioSymbols.has(right.symbol) ? 1 : 0;
      return rightOwned - leftOwned || right.matchScore - left.matchScore;
    });
    const entity = rankedEntities[0];
    if (!entity) return [];
    const tone = toneFor(entity.sentimentScore);
    const relevance = Math.max(1, Math.min(100, Math.round(entity.matchScore)));
    const category = categoryFor(article.title, entity.assetType);
    const item: IntelligenceItem = {
      id: article.externalId,
      type: entity.assetType,
      tone,
      symbol: entity.symbol,
      name: entity.name,
      title: article.title,
      summary: article.summary,
      source: article.source,
      sourceUrl: article.url,
      age: ageFor(article.publishedAt, now),
      category,
      relevance,
      sources: 1 + article.similarSourceCount,
      impact: impactFor(tone, relevance),
      reason: reasonFor(category, tone, entity.symbol),
      tags: [category, entity.assetType === "crypto" ? "Crypto" : "US market"],
      publishedAt: article.publishedAt,
      sentimentScore: entity.sentimentScore,
    };
    return [
      {
        item,
        portfolioLinked,
      },
    ];
  });
  mapped.sort(
    (left, right) =>
      Date.parse(right.item.publishedAt) - Date.parse(left.item.publishedAt) ||
      Number(right.portfolioLinked) - Number(left.portfolioLinked) ||
      right.item.relevance - left.item.relevance,
  );
  const items = mapped.map(({ item }) => item);
  const averageSentiment =
    items.length === 0
      ? 0
      : items.reduce((total, item) => total + item.sentimentScore, 0) /
        items.length;
  const marketScore = Math.max(
    0,
    Math.min(100, Math.round(50 + averageSentiment * 50)),
  );
  const watchlistBySymbol = new Map<
    string,
    {
      symbol: string;
      name: string;
      sentimentTotal: number;
      articleCount: number;
      latestPublishedAt: number;
    }
  >();
  for (const item of items) {
    const existing = watchlistBySymbol.get(item.symbol);
    const publishedAt = Date.parse(item.publishedAt);
    if (existing) {
      existing.sentimentTotal += item.sentimentScore;
      existing.articleCount += 1;
      existing.latestPublishedAt = Math.max(
        existing.latestPublishedAt,
        publishedAt,
      );
    } else {
      watchlistBySymbol.set(item.symbol, {
        symbol: item.symbol,
        name: item.name,
        sentimentTotal: item.sentimentScore,
        articleCount: 1,
        latestPublishedAt: publishedAt,
      });
    }
  }
  const watchlist = [...watchlistBySymbol.values()]
    .sort((left, right) => right.latestPublishedAt - left.latestPublishedAt)
    .slice(0, 4)
    .map((asset) => {
      const averageSentiment = asset.sentimentTotal / asset.articleCount;
      return {
        symbol: asset.symbol,
        name: asset.name,
        score: Math.max(
          0,
          Math.min(100, Math.round(50 + averageSentiment * 50)),
        ),
        change: Math.round(averageSentiment * 30),
        tone: toneFor(averageSentiment),
      };
    });

  return {
    source: "marketaux",
    sourceLabel: "Live · Marketaux",
    updatedAt: (options.updatedAt ?? now).toISOString(),
    marketScore,
    marketLabel: marketLabelFor(marketScore),
    summary: summaryFor(items),
    totalReports: options.totalReports ?? items.length,
    attentionCount: items.filter((item) => item.tone === "negative").length,
    portfolioLinks: mapped.filter((entry) => entry.portfolioLinked).length,
    items,
    watchlist,
  };
}

export async function fetchMarketauxNews({
  apiToken,
  apiBaseUrl,
  symbols,
  entityTypes,
  now = new Date(),
  fetcher = fetch,
}: MarketauxProviderOptions): Promise<MarketauxNewsBatch> {
  const url = new URL("/v1/news/all", apiBaseUrl);
  url.searchParams.set("api_token", apiToken);
  url.searchParams.set("language", "en");
  url.searchParams.set("filter_entities", "true");
  url.searchParams.set("must_have_entities", "true");
  url.searchParams.set("group_similar", "true");
  url.searchParams.set(
    "published_after",
    marketauxDateTime(new Date(now.getTime() - 24 * 60 * 60 * 1000)),
  );
  if (symbols.length > 0) url.searchParams.set("symbols", symbols.join(","));
  if (entityTypes && entityTypes.length > 0)
    url.searchParams.set("entity_types", entityTypes.join(","));

  const response = await fetcher(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  const payload = (await response.json()) as MarketauxResponse;
  if (!response.ok || payload.error) {
    throw new Error(
      payload.error?.message ?? `Marketaux returned ${response.status}`,
    );
  }

  const articles = (payload.data ?? [])
    .map(normalizeArticle)
    .filter((article): article is StoredNewsArticle => article !== null);
  if (articles.length === 0)
    throw new Error("Marketaux returned no matching articles");
  return { found: payload.meta?.found ?? articles.length, articles };
}

export async function fetchMarketauxIntelligence(
  options: MarketauxProviderOptions,
): Promise<MarketIntelligenceSnapshot> {
  const batch = await fetchMarketauxNews(options);
  return buildMarketIntelligenceSnapshot(batch.articles, {
    now: options.now,
    totalReports: batch.found,
  });
}
