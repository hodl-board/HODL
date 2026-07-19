"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bitcoin,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  Flame,
  Newspaper,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { MarketIntelligenceSnapshot } from "@/modules/sentiment/types";

type AssetType = "stock" | "crypto";
type Tone = "positive" | "negative" | "neutral";

type IntelligenceItem = MarketIntelligenceSnapshot["items"][number];

const filters: Array<{ value: "all" | AssetType; label: string }> = [
  { value: "all", label: "All signals" },
  { value: "stock", label: "US stocks" },
  { value: "crypto", label: "Crypto" },
];

function toneClasses(tone: Tone) {
  if (tone === "positive")
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  if (tone === "negative")
    return "bg-rose-500/10 text-rose-700 dark:text-rose-300";
  return "bg-amber-500/10 text-amber-700 dark:text-amber-300";
}

function sentimentPercent(score: number) {
  return Math.max(-100, Math.min(100, Math.round(score * 100)));
}

function signedScore(score: number) {
  const value = sentimentPercent(score);
  return `${value > 0 ? "+" : ""}${value}`;
}

function toneLabel(tone: Tone) {
  if (tone === "positive") return "Positive";
  if (tone === "negative") return "Negative";
  return "Neutral";
}

export function SentimentDashboard({
  snapshot,
}: {
  snapshot: MarketIntelligenceSnapshot;
}) {
  const intelligenceItems: IntelligenceItem[] = snapshot.items;
  const watchAssets = snapshot.watchlist;
  const marketScore = snapshot.marketScore;
  const marketLabel = snapshot.marketLabel;
  const [filter, setFilter] = useState<"all" | AssetType>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(intelligenceItems[0]?.id ?? "");
  const analysisRef = useRef<HTMLElement>(null);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return intelligenceItems.filter((item) => {
      const matchesType = filter === "all" || item.type === filter;
      const matchesQuery =
        !normalized ||
        `${item.symbol} ${item.title} ${item.summary}`
          .toLowerCase()
          .includes(normalized);
      return matchesType && matchesQuery;
    });
  }, [filter, intelligenceItems, query]);

  const selected =
    intelligenceItems.find((item) => item.id === selectedId) ??
    filtered[0] ??
    intelligenceItems[0];
  const selectedSentiment = selected
    ? sentimentPercent(selected.sentimentScore)
    : 0;

  function showImpactAnalysis(itemId: string) {
    setSelectedId(itemId);
    requestAnimationFrame(() => {
      analysisRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-primary/20 bg-primary/8 text-[10px] text-primary"
            >
              <span className="size-1.5 rounded-full bg-primary" />
              {snapshot.sourceLabel}
            </Badge>
            <span className="text-[11px] text-muted-foreground">
              Updated{" "}
              {snapshot.source === "marketaux"
                ? "from Marketaux"
                : "live source unavailable"}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Market intelligence
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            What matters now, ranked by likely portfolio impact.
          </p>
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(290px,.65fr)]">
        <div className="relative overflow-hidden rounded-2xl bg-white p-5 text-card-foreground ring-1 ring-emerald-950/10 [--market-track:rgba(23,23,25,.08)] sm:p-6 dark:bg-[#14251e] dark:text-white dark:ring-white/8 dark:[--market-track:rgba(255,255,255,.08)]">
          <div className="absolute -right-20 -top-24 size-72 rounded-full bg-emerald-300/8 blur-3xl dark:bg-emerald-300/10" />
          <div className="relative grid gap-7 sm:grid-cols-[auto_1fr] sm:items-center">
            <div
              className="grid size-28 place-items-center rounded-full p-2"
              style={{
                background: `conic-gradient(#69d693 0 ${marketScore}%, var(--market-track) ${marketScore}% 100%)`,
              }}
            >
              <div className="grid size-full place-items-center rounded-full bg-white text-center dark:bg-[#14251e]">
                <div>
                  <strong className="block text-3xl font-semibold tracking-tight">
                    {marketScore}
                  </strong>
                  <span className="text-[10px] uppercase tracking-[.16em] text-muted-foreground dark:text-white/55">
                    {marketLabel}
                  </span>
                </div>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <Sparkles className="size-3.5" /> Market pulse
              </div>
              <h2 className="mt-2 max-w-xl text-xl font-medium leading-snug sm:text-2xl">
                {snapshot.summary}
              </h2>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted-foreground dark:text-white/55">
                {snapshot.totalReports} recent reports collapsed into{" "}
                {intelligenceItems.length} distinct events.{" "}
                {snapshot.portfolioLinks} are directly related to your tracked
                assets.
              </p>
            </div>
          </div>
          <div className="relative mt-5 grid grid-cols-3 divide-x divide-foreground/10 border-t border-foreground/10 pt-4 dark:divide-white/10 dark:border-white/10">
            <div>
              <span className="block text-lg font-semibold">
                {intelligenceItems.length}
              </span>
              <span className="text-[10px] text-muted-foreground dark:text-white/45">
                New events
              </span>
            </div>
            <div className="pl-4">
              <span className="block text-lg font-semibold text-rose-600 dark:text-rose-300">
                {snapshot.attentionCount}
              </span>
              <span className="text-[10px] text-muted-foreground dark:text-white/45">
                Need attention
              </span>
            </div>
            <div className="pl-4">
              <span className="block text-lg font-semibold">
                {snapshot.portfolioLinks}
              </span>
              <span className="text-[10px] text-muted-foreground dark:text-white/45">
                Portfolio links
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-card/75 p-5 ring-1 ring-foreground/10">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium">Attention map</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Sentiment change in 24 hours
              </p>
            </div>
            <Flame className="size-4 text-orange-500" />
          </div>
          <div className="mt-4 space-y-4">
            {watchAssets.map((asset) => (
              <div
                key={asset.symbol}
                className="grid grid-cols-[40px_1fr_auto] items-center gap-3"
              >
                <div className="grid size-9 place-items-center rounded-xl bg-muted text-[10px] font-semibold">
                  {asset.symbol}
                </div>
                <div className="min-w-0">
                  <div className="flex justify-between text-xs">
                    <span className="truncate font-medium">{asset.name}</span>
                    <span className="text-muted-foreground">{asset.score}</span>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        asset.tone === "negative"
                          ? "bg-rose-500"
                          : "bg-emerald-500",
                      )}
                      style={{ width: `${asset.score}%` }}
                    />
                  </div>
                </div>
                <span
                  className={cn(
                    "flex items-center text-[10px] font-medium",
                    asset.change < 0
                      ? "text-rose-600 dark:text-rose-300"
                      : "text-emerald-600 dark:text-emerald-300",
                  )}
                >
                  {asset.change < 0 ? (
                    <ArrowDownRight className="size-3" />
                  ) : (
                    <ArrowUpRight className="size-3" />
                  )}
                  {Math.abs(asset.change)}
                </span>
              </div>
            ))}
            {watchAssets.length === 0 ? (
              <div className="grid min-h-32 place-items-center text-center text-xs text-muted-foreground">
                No live sentiment data for your holdings
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.65fr)]">
        <section className="overflow-hidden rounded-2xl bg-card/75 ring-1 ring-foreground/10">
          <div className="border-b border-border/70 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-medium">Signal feed</h2>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Newest first · duplicates merged
                </p>
              </div>
              <div className="relative sm:w-56">
                <Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search symbol or event"
                  className="h-9 bg-background/60 pl-9 text-xs"
                />
              </div>
            </div>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
              {filters.map((item) => (
                <button
                  type="button"
                  key={item.value}
                  onClick={() => setFilter(item.value)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors",
                    filter === item.value
                      ? "bg-foreground text-background"
                      : "bg-muted text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-border/60">
            {filtered.map((item) => {
              const hasOriginal =
                Boolean(item.sourceUrl) && item.sourceUrl !== "#";
              return (
                <article
                  key={item.id}
                  className={cn(
                    "group transition-colors hover:bg-muted/45",
                    selected?.id === item.id && "bg-primary/[.045]",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className="w-full p-4 pb-3 text-left sm:p-5 sm:pb-3"
                  >
                    <div className="flex gap-3.5">
                      <div
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-xl text-[10px] font-semibold",
                          toneClasses(item.tone),
                        )}
                      >
                        {item.type === "crypto" ? (
                          <Bitcoin className="size-4" />
                        ) : (
                          item.symbol.slice(0, 4)
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-semibold">
                            {item.symbol}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {item.category}
                          </span>
                          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Clock3 className="size-2.5" />
                            {item.age}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[9px] font-semibold",
                              toneClasses(item.tone),
                            )}
                            title="Color represents the article sentiment score"
                          >
                            {toneLabel(item.tone)}{" "}
                            {signedScore(item.sentimentScore)}
                          </span>
                          <span className="text-[9px] text-muted-foreground">
                            {item.relevance}% relevance
                          </span>
                        </div>
                        <h3 className="text-sm font-medium leading-snug sm:text-[15px]">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {item.summary}
                        </p>
                      </div>
                    </div>
                  </button>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-4 text-[10px] text-muted-foreground sm:px-5 sm:pb-5">
                    <span>{item.source}</span>
                    <span>{item.sources} sources merged</span>
                    <div className="ml-auto flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => showImpactAnalysis(item.id)}
                        className="flex items-center gap-1 font-medium text-foreground transition-colors hover:text-primary"
                      >
                        Impact analysis <ChevronRight className="size-3" />
                      </button>
                      {hasOriginal ? (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 font-medium text-primary hover:underline"
                        >
                          Original <ExternalLink className="size-3" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
            {filtered.length === 0 ? (
              <div className="grid min-h-40 place-items-center text-xs text-muted-foreground">
                No matching signals
              </div>
            ) : null}
          </div>
        </section>

        {selected ? (
          <aside
            ref={analysisRef}
            className="h-fit scroll-mt-24 rounded-2xl bg-card/75 p-5 ring-1 ring-foreground/10 xl:sticky xl:top-24"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[.14em] text-muted-foreground">
                  Impact analysis
                </p>
                <Badge
                  className={cn("mt-2 border-0", toneClasses(selected.tone))}
                >
                  {selected.impact}
                </Badge>
              </div>
              <span className="text-[10px] text-muted-foreground">
                Automated news signal
              </span>
            </div>
            <h2 className="mt-4 text-lg font-medium leading-snug">
              Why this may move {selected.symbol}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {selected.reason}
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-muted/65 p-3">
                <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
                  Sentiment
                </p>
                <p
                  className={cn(
                    "mt-1 text-base font-semibold",
                    toneClasses(selected.tone),
                    "bg-transparent",
                  )}
                >
                  {signedScore(selected.sentimentScore)}
                </p>
              </div>
              <div className="rounded-xl bg-muted/65 p-3">
                <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
                  Relevance
                </p>
                <p className="mt-1 text-base font-semibold">
                  {selected.relevance}%
                </p>
              </div>
              <div className="rounded-xl bg-muted/65 p-3">
                <p className="text-[9px] uppercase tracking-wide text-muted-foreground">
                  Coverage
                </p>
                <p className="mt-1 text-base font-semibold">
                  {selected.sources}
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-4 rounded-xl border border-border/70 p-3.5">
              <div>
                <div className="flex justify-between text-[10px]">
                  <span className="font-medium">Sentiment direction</span>
                  <span className="text-muted-foreground">
                    {toneLabel(selected.tone)}
                  </span>
                </div>
                <div className="relative mt-2 h-1.5 rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500">
                  <span className="absolute left-1/2 top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-background/80" />
                  <span
                    className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow-sm"
                    style={{ left: `${(selectedSentiment + 100) / 2}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px]">
                  <span className="font-medium">Entity relevance</span>
                  <span className="text-muted-foreground">
                    {selected.relevance}/100
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${selected.relevance}%` }}
                  />
                </div>
              </div>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">
              Sentiment measures language direction. Relevance measures how
              strongly the article is associated with {selected.symbol}. Neither
              score predicts the size of a price move.
            </p>
            <div className="my-5 h-px bg-border/70" />
            <div className="space-y-3">
              <div className="flex gap-3">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="text-xs font-medium">Original publisher</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {selected.source}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <Newspaper className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="text-xs font-medium">Coverage velocity</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {selected.sources} independent reports in the event cluster
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <Clock3 className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="text-xs font-medium">Published</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {selected.age} ago
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {selected.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-muted px-2 py-1 text-[10px] text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
            {selected.sourceUrl && selected.sourceUrl !== "#" ? (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="mt-5 w-full bg-background/50 text-xs"
              >
                <a
                  href={selected.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open original source <ExternalLink className="size-3" />
                </a>
              </Button>
            ) : null}
            <div className="mt-5 rounded-xl bg-amber-500/[.07] p-3 text-[10px] leading-relaxed text-amber-800 dark:text-amber-200">
              <ShieldAlert className="mr-1.5 inline size-3" />
              Automated ranking is a research aid, not investment advice.
              Confirm primary sources before acting.
            </div>
          </aside>
        ) : (
          <aside className="grid min-h-64 place-items-center rounded-2xl bg-card/75 p-6 text-center ring-1 ring-foreground/10 xl:sticky xl:top-24">
            <div>
              <Newspaper className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">
                No live news for your holdings
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Only verified Marketaux results will appear here.
              </p>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
