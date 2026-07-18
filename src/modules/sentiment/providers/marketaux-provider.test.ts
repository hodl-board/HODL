import { describe, expect, it, vi } from "vitest";
import {
  buildMarketIntelligenceSnapshot,
  fetchMarketauxIntelligence,
  fetchMarketauxNews,
  type StoredNewsArticle,
} from "./marketaux-provider";

describe("Marketaux intelligence provider", () => {
  it("maps live articles into the dashboard model", async () => {
    let requestedUrl = "";
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      requestedUrl = String(input);
      return Response.json({
        meta: { found: 8, returned: 1 },
        data: [
          {
            uuid: "article-1",
            title: "Bitcoin ETF inflows accelerate",
            description:
              "Institutional demand strengthened during the session.",
            url: "https://example.com/article-1",
            source: "example.com",
            published_at: "2026-07-17T07:30:00.000Z",
            similar: [{ uuid: "article-2" }],
            entities: [
              {
                symbol: "BTCUSD",
                name: "Bitcoin USD",
                type: "cryptocurrency",
                match_score: 84.4,
                sentiment_score: 0.6,
              },
            ],
          },
        ],
      });
    });

    const snapshot = await fetchMarketauxIntelligence({
      apiToken: "test-token",
      apiBaseUrl: "https://api.marketaux.com",
      symbols: ["BTCUSD"],
      entityTypes: ["cryptocurrency"],
      now: new Date("2026-07-17T08:00:00.000Z"),
      fetcher: fetcher as unknown as typeof fetch,
    });

    expect(snapshot.source).toBe("marketaux");
    expect(snapshot.totalReports).toBe(8);
    expect(snapshot.items[0]).toMatchObject({
      symbol: "BTC",
      type: "crypto",
      tone: "positive",
      relevance: 84,
      sources: 2,
      age: "30 min",
      sourceUrl: "https://example.com/article-1",
    });
    expect(requestedUrl).toContain("symbols=BTCUSD");
    expect(requestedUrl).toContain("entity_types=cryptocurrency");
    expect(requestedUrl).toContain("published_after=2026-07-16T08%3A00%3A00");
  });

  it("rejects an unsuccessful provider response", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      void input;
      return Response.json(
        { error: { message: "Daily request limit reached" } },
        { status: 429 },
      );
    });

    await expect(
      fetchMarketauxIntelligence({
        apiToken: "test-token",
        apiBaseUrl: "https://api.marketaux.com",
        symbols: [],
        fetcher: fetcher as unknown as typeof fetch,
      }),
    ).rejects.toThrow("Daily request limit reached");
  });

  it("keeps global entities but filters the personal feed when reading", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({
        data: [
          {
            uuid: "article-global",
            title: "Chipmakers react to new export policy",
            published_at: "2026-07-17T07:30:00.000Z",
            entities: [
              {
                symbol: "NVDA",
                name: "NVIDIA",
                type: "equity",
                match_score: 92,
                sentiment_score: -0.2,
              },
              {
                symbol: "AMD",
                name: "AMD",
                type: "equity",
                match_score: 70,
                sentiment_score: 0.1,
              },
            ],
          },
          {
            uuid: "article-unowned",
            title: "Coinbase announces a new product",
            published_at: "2026-07-17T07:45:00.000Z",
            entities: [
              {
                symbol: "COIN",
                name: "Coinbase",
                type: "equity",
                match_score: 95,
                sentiment_score: 0.3,
              },
            ],
          },
        ],
      }),
    );
    const batch = await fetchMarketauxNews({
      apiToken: "test-token",
      apiBaseUrl: "https://api.marketaux.com",
      symbols: ["NVDA", "AMD"],
      now: new Date("2026-07-17T08:00:00.000Z"),
      fetcher: fetcher as unknown as typeof fetch,
    });

    expect(batch.articles[0].entities.map((entity) => entity.symbol)).toEqual([
      "NVDA",
      "AMD",
    ]);
    const snapshot = buildMarketIntelligenceSnapshot(batch.articles, {
      now: new Date("2026-07-17T08:00:00.000Z"),
      portfolioSymbols: ["AMD"],
      onlyPortfolioLinked: true,
    });
    expect(snapshot.items).toHaveLength(1);
    expect(snapshot.items[0].symbol).toBe("AMD");
    expect(snapshot.portfolioLinks).toBe(1);
  });

  it("orders the feed newest first and aggregates duplicate attention symbols", () => {
    const articles: StoredNewsArticle[] = [
      {
        externalId: "older-nvidia",
        title: "NVIDIA receives an analyst upgrade",
        summary: "Older but highly relevant coverage.",
        url: "https://example.com/older-nvidia",
        source: "Example",
        publishedAt: "2026-07-17T06:00:00.000Z",
        similarSourceCount: 0,
        entities: [
          {
            symbol: "NVDA",
            providerSymbol: "NVDA",
            name: "NVIDIA",
            assetType: "stock",
            industry: null,
            matchScore: 99,
            sentimentScore: 0.4,
          },
        ],
      },
      {
        externalId: "newer-amd",
        title: "AMD announces a product update",
        summary: "The most recently published report.",
        url: "https://example.com/newer-amd",
        source: "Example",
        publishedAt: "2026-07-17T07:30:00.000Z",
        similarSourceCount: 0,
        entities: [
          {
            symbol: "AMD",
            providerSymbol: "AMD",
            name: "AMD",
            assetType: "stock",
            industry: null,
            matchScore: 40,
            sentimentScore: 0.2,
          },
        ],
      },
      {
        externalId: "newer-nvidia",
        title: "NVIDIA faces an export review",
        summary: "A second NVIDIA event.",
        url: "https://example.com/newer-nvidia",
        source: "Example",
        publishedAt: "2026-07-17T07:00:00.000Z",
        similarSourceCount: 0,
        entities: [
          {
            symbol: "NVDA",
            providerSymbol: "NVDA",
            name: "NVIDIA",
            assetType: "stock",
            industry: null,
            matchScore: 80,
            sentimentScore: -0.2,
          },
        ],
      },
    ];

    const snapshot = buildMarketIntelligenceSnapshot(articles, {
      now: new Date("2026-07-17T08:00:00.000Z"),
      portfolioSymbols: ["NVDA"],
    });

    expect(snapshot.items.map((item) => item.id)).toEqual([
      "newer-amd",
      "newer-nvidia",
      "older-nvidia",
    ]);
    expect(snapshot.watchlist.map((asset) => asset.symbol)).toEqual([
      "AMD",
      "NVDA",
    ]);
    expect(snapshot.watchlist[1]).toMatchObject({
      symbol: "NVDA",
      score: 55,
      change: 3,
      tone: "neutral",
    });
  });
});
