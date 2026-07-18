import {
  ArrowDownRight,
  ArrowUpRight,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { useI18n } from "./i18n-context";
import type { MarketIntelligenceSnapshot } from "./types";

function EmptyIntelligence({ text }: { text: string }) {
  return <div className="empty-state">{text}</div>;
}

function sentimentPercent(score: number) {
  return Math.max(-100, Math.min(100, Math.round(score * 100)));
}

function signedSentiment(score: number) {
  const value = sentimentPercent(score);
  return `${value > 0 ? "+" : ""}${value}`;
}

export function SentimentScreen({
  snapshot,
}: {
  snapshot: MarketIntelligenceSnapshot | null;
}) {
  const { t } = useI18n();
  const [assetFilter, setAssetFilter] = useState<"all" | "stock" | "crypto">(
    "all",
  );
  const intelligenceItems = snapshot?.items ?? [];
  const visibleSignals = intelligenceItems.filter((item) => {
    if (assetFilter === "all") return true;
    return item.type === assetFilter;
  });
  const hasLiveItems =
    snapshot?.source === "marketaux" && intelligenceItems.length > 0;
  const marketTone =
    (snapshot?.marketScore ?? 50) >= 60
      ? "positive"
      : (snapshot?.marketScore ?? 50) <= 40
        ? "negative"
        : "neutral";
  if (!hasLiveItems) {
    return (
      <div className="sentiment-stack">
        <section className="sentiment-section">
          <div className="sentiment-hero-top">
            <span className="preview-pill">{t("Live data")}</span>
            <span>
              {snapshot?.sourceLabel ??
                t("Live source temporarily unavailable")}
            </span>
          </div>
          <EmptyIntelligence text={t("No live news for your holdings")} />
        </section>
      </div>
    );
  }

  return (
    <div className="sentiment-stack">
      <section className={`sentiment-hero sentiment-${marketTone}`}>
        <div className="sentiment-hero-top">
          <span className="preview-pill">{t("Live data")}</span>
          <span>{snapshot.sourceLabel}</span>
        </div>
        <div className="sentiment-pulse">
          <div className={`pulse-score ${marketTone}`}>
            <strong>{snapshot.marketScore}</strong>
            <span>{snapshot.marketLabel}</span>
          </div>
          <div>
            <p className="pulse-label">
              <Sparkles size={13} /> {t("Market pulse")}
            </p>
            <h2>{snapshot.summary}</h2>
          </div>
        </div>
        <div className="pulse-stats">
          <div>
            <strong>{snapshot.items.length}</strong>
            <span>{t("New events")}</span>
          </div>
          <div>
            <strong className="negative">{snapshot.attentionCount}</strong>
            <span>{t("Needs attention")}</span>
          </div>
          <div>
            <strong>{snapshot.portfolioLinks}</strong>
            <span>{t("Related holdings")}</span>
          </div>
        </div>
      </section>

      <section className="sentiment-section attention-map">
        <div className="section-title">
          <h3>{t("Attention map")}</h3>
          <span>{t("Sentiment from recent live coverage")}</span>
        </div>
        <div className="attention-list">
          {snapshot.watchlist.map((asset) => (
            <div className="attention-row" key={asset.symbol}>
              <div className="attention-symbol">{asset.symbol}</div>
              <div className="attention-copy">
                <div>
                  <strong>{asset.name}</strong>
                  <span>{asset.score}</span>
                </div>
                <div className="attention-track">
                  <span
                    className={asset.tone}
                    style={{ width: `${asset.score}%` }}
                  />
                </div>
              </div>
              <span
                className={`attention-change ${asset.change < 0 ? "negative" : "positive"}`}
              >
                {asset.change < 0 ? (
                  <ArrowDownRight size={13} />
                ) : (
                  <ArrowUpRight size={13} />
                )}
                {Math.abs(asset.change)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <div className="sentiment-filters">
        {(
          [
            ["all", t("All")],
            ["stock", t("Stocks")],
            ["crypto", t("Crypto")],
          ] as const
        ).map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={assetFilter === value ? "active" : ""}
            onClick={() => setAssetFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="sentiment-section">
        <div className="section-title">
          <h3>{t("Important signals")}</h3>
          <span>{t("Duplicate coverage merged")}</span>
        </div>
        <div className="signal-list">
          {visibleSignals.map((item) => (
            <article className="signal-row signal-card" key={item.id}>
              <div className="signal-card-head">
                <div className={`signal-symbol ${item.tone}`}>
                  {item.symbol}
                </div>
                <div className="signal-copy">
                  <div className="signal-meta">
                    <span>{item.source}</span>
                    <span>{item.age}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <span className={`impact-pill ${item.tone}`}>
                    {item.impact}
                  </span>
                </div>
              </div>
              <div className="signal-metrics">
                <div>
                  <span>{t("Sentiment")}</span>
                  <strong className={item.tone}>
                    {signedSentiment(item.sentimentScore)}
                  </strong>
                </div>
                <div>
                  <span>{t("Relevance")}</span>
                  <strong>{item.relevance}%</strong>
                </div>
                <div>
                  <span>{t("Coverage")}</span>
                  <strong>{item.sources}</strong>
                </div>
              </div>
              {item.sourceUrl && item.sourceUrl !== "#" ? (
                <a
                  className="signal-inline-source"
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("Open original source")} <ExternalLink size={12} />
                </a>
              ) : null}
            </article>
          ))}
          {visibleSignals.length === 0 ? (
            <EmptyIntelligence text={t("No live news for this filter")} />
          ) : null}
        </div>
      </section>

      <p className="sentiment-disclaimer">
        {t(
          "Automated ranking is for research only and is not investment advice.",
        )}
      </p>
    </div>
  );
}
