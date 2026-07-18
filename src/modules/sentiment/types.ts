export type IntelligenceAssetType = "stock" | "crypto";
export type IntelligenceTone = "positive" | "negative" | "neutral";
export type IntelligenceSource = "marketaux" | "unavailable";

export interface IntelligenceItem {
  id: string;
  type: IntelligenceAssetType;
  tone: IntelligenceTone;
  symbol: string;
  name: string;
  title: string;
  summary: string;
  source: string;
  sourceUrl: string;
  age: string;
  category: string;
  relevance: number;
  sources: number;
  impact: string;
  reason: string;
  tags: string[];
  publishedAt: string;
  sentimentScore: number;
}

export interface IntelligenceWatchAsset {
  symbol: string;
  name: string;
  score: number;
  change: number;
  tone: IntelligenceTone;
}

export interface MarketIntelligenceSnapshot {
  source: IntelligenceSource;
  sourceLabel: string;
  updatedAt: string;
  marketScore: number;
  marketLabel: string;
  summary: string;
  totalReports: number;
  attentionCount: number;
  portfolioLinks: number;
  items: IntelligenceItem[];
  watchlist: IntelligenceWatchAsset[];
}
