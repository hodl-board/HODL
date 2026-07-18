import { Browser } from "@capacitor/browser";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  ExternalLink,
  FileSpreadsheet,
  LockKeyhole,
  LoaderCircle,
  Menu,
  Monitor,
  MoreHorizontal,
  Moon,
  Radar,
  ShieldCheck,
  Sparkles,
  Settings,
  Sun,
  UploadCloud,
  X,
} from "lucide-react";
import type { CSSProperties, FormEvent } from "react";
import { useMemo, useState } from "react";
import type { AppearancePreference } from "./appearance";
import { compactMoney, money, percent, quantity, shortDate } from "./format";
import { useI18n } from "./i18n-context";
import { dailyGainAmount, holdingReturnRate } from "./portfolio-metrics";
import type {
  Account,
  ApiConnection,
  CsvImportResult,
  Currency,
  FirstradeConnection,
  Holding,
  MarketIntelligenceSnapshot,
  Portfolio,
  SchwabConnection,
  Transaction,
  User,
} from "./types";

const incomingTransactionTypes = new Set([
  "Buy",
  "Deposit",
  "Dividend",
  "Staking reward",
]);
const outgoingTransactionTypes = new Set(["Sell", "Withdrawal"]);

function BrandMark({ label = "" }: { label?: string }) {
  return <img className="brand-mark" src="/hodl-icon.png" alt={label} />;
}

export function LoadingScreen() {
  return (
    <div className="center-screen">
      <BrandMark label="HODL" />
      <LoaderCircle className="spin muted" size={22} />
    </div>
  );
}

export function LoginScreen({
  onLogin,
  onSocialLogin,
  socialProviders,
  onCreateAccount,
  busy,
  error,
  notice,
}: {
  onLogin: (input: {
    email: string;
    password: string;
    remember: boolean;
  }) => Promise<void>;
  onSocialLogin: (
    provider: "google" | "apple",
    remember: boolean,
  ) => Promise<void>;
  socialProviders: { google: boolean; apple: boolean };
  onCreateAccount: () => void;
  busy: boolean;
  error: string | null;
  notice: string | null;
}) {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    setEmail(normalizedEmail);
    void onLogin({ email: normalizedEmail, password, remember });
  };
  return (
    <main className="auth-screen">
      <div className="auth-glow" />
      <section className="auth-content">
        <div className="brand-lockup">
          <BrandMark />
          <span>HODL</span>
        </div>
        <div className="auth-copy">
          <p className="eyebrow">{t("Secure portfolio").toUpperCase()}</p>
          <h1>{t("Sign in to HODL")}</h1>
          <p>
            {t("One account for a complete view of stocks and digital assets.")}
          </p>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <div className="social-login-grid">
            <button
              className="social-login-button google-login"
              type="button"
              disabled={busy || !socialProviders.google}
              onClick={() => void onSocialLogin("google", remember)}
            >
              <svg
                className="google-mark"
                aria-hidden="true"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  fill="#4285F4"
                  d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.92h5.38a4.6 4.6 0 0 1-2 3.02v2.55h3.24c1.9-1.75 2.98-4.33 2.98-7.42Z"
                />
                <path
                  fill="#34A853"
                  d="M12 22c2.7 0 4.98-.9 6.63-2.35l-3.24-2.55c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.63A10 10 0 0 0 12 22Z"
                />
                <path
                  fill="#FBBC05"
                  d="M6.39 13.93A6.02 6.02 0 0 1 6.07 12c0-.67.12-1.32.32-1.93V7.44H3.04A10 10 0 0 0 2 12c0 1.64.39 3.19 1.04 4.56l3.35-2.63Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.94c1.47 0 2.79.5 3.82 1.5l2.88-2.88A9.65 9.65 0 0 0 12 2a10 10 0 0 0-8.96 5.44l3.35 2.63C7.18 7.7 9.39 5.94 12 5.94Z"
                />
              </svg>
              {t("Continue with Google")}
            </button>
            <button
              className="social-login-button apple-login"
              type="button"
              disabled={busy || !socialProviders.apple}
              onClick={() => void onSocialLogin("apple", remember)}
            >
              <span className="apple-mark" aria-hidden="true">
                
              </span>
              {t("Continue with Apple")}
            </button>
          </div>
          <div className="auth-divider">
            <span>{t("or use email")}</span>
          </div>
          <label>
            {t("Email")}
            <input
              autoCapitalize="none"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              onBlur={() => setEmail((value) => value.trim().toLowerCase())}
              placeholder="name@example.com"
              required
            />
          </label>
          <label>
            {t("Password")}
            <input
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={t("Enter password")}
              required
            />
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            <span>{t("Keep me signed in on this device")}</span>
          </label>
          {notice ? <InlineSuccess message={notice} /> : null}
          {error ? <InlineError message={error} /> : null}
          <button className="primary-button" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={18} /> : null}
            {t("Sign in")}
          </button>
          <button
            className="text-button"
            type="button"
            onClick={onCreateAccount}
            disabled={busy}
          >
            {t("No account?")} <strong>{t("Create account")}</strong>
          </button>
        </form>
        <div className="auth-trust">
          <span>
            <ShieldCheck size={14} /> {t("Read-only access")}
          </span>
          <span>
            <LockKeyhole size={14} /> {t("Encrypted credentials")}
          </span>
        </div>
      </section>
    </main>
  );
}

export function RegisterScreen({
  onRegister,
  onBack,
  busy,
  error,
}: {
  onRegister: (input: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<void>;
  onBack: () => void;
  busy: boolean;
  error: string | null;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  return (
    <main className="auth-screen register-screen">
      <div className="auth-glow" />
      <section className="auth-content register-content">
        <button
          className="back-button"
          onClick={onBack}
          aria-label={t("Back to sign in")}
        >
          <ChevronLeft />
        </button>
        <div className="brand-lockup compact-lockup">
          <BrandMark />
          <span>HODL</span>
        </div>
        <div className="auth-copy register-copy">
          <p className="eyebrow">{t("Create your account").toUpperCase()}</p>
          <h1>{t("Get started with HODL")}</h1>
          <p>{t("Verify your email after creating the account.")}</p>
        </div>
        <form
          className="auth-form register-form"
          onSubmit={(event) => {
            event.preventDefault();
            const normalizedName = name.trim();
            const normalizedEmail = email.trim().toLowerCase();
            setName(normalizedName);
            setEmail(normalizedEmail);
            void onRegister({
              name: normalizedName,
              email: normalizedEmail,
              password,
              confirmPassword,
            });
          }}
        >
          <label>
            {t("Name")}
            <input
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("Your name")}
              minLength={2}
              maxLength={80}
              required
            />
          </label>
          <label>
            {t("Email")}
            <input
              autoCapitalize="none"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              onBlur={() => setEmail((value) => value.trim().toLowerCase())}
              placeholder="name@example.com"
              required
            />
          </label>
          <div className="password-grid">
            <label>
              {t("Password")}
              <input
                autoComplete="new-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("At least 12 characters")}
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            <label>
              {t("Confirm password")}
              <input
                autoComplete="new-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder={t("Enter again")}
                minLength={12}
                maxLength={128}
                required
              />
            </label>
          </div>
          {error ? <InlineError message={error} /> : null}
          <button
            className="primary-button"
            disabled={
              busy || password.length < 12 || password !== confirmPassword
            }
          >
            {busy ? <LoaderCircle className="spin" size={18} /> : null}
            {t("Create account")}
          </button>
          <button
            className="text-button"
            type="button"
            onClick={onBack}
            disabled={busy}
          >
            {t("Already have an account?")}{" "}
            <strong>{t("Back to sign in")}</strong>
          </button>
        </form>
      </section>
    </main>
  );
}

export function MfaScreen({
  onVerify,
  onBack,
  busy,
  error,
}: {
  onVerify: (code: string) => Promise<void>;
  onBack: () => void;
  busy: boolean;
  error: string | null;
}) {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  return (
    <main className="auth-screen">
      <section className="auth-content mfa-content">
        <button className="back-button" onClick={onBack} aria-label={t("Back")}>
          <ChevronLeft />
        </button>
        <div className="mfa-icon">
          <ShieldCheck />
        </div>
        <div className="auth-copy">
          <p className="eyebrow">TWO-FACTOR AUTHENTICATION</p>
          <h1>{t("Verify identity")}</h1>
          <p>{t("Enter the 6-digit authenticator code or a recovery code.")}</p>
        </div>
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault();
            void onVerify(code);
          }}
        >
          <input
            className="code-input"
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="000 000"
          />
          {error ? <InlineError message={error} /> : null}
          <button className="primary-button" disabled={busy || code.length < 6}>
            {busy ? <LoaderCircle className="spin" size={18} /> : null}
            {t("Verify and sign in")}
          </button>
        </form>
      </section>
    </main>
  );
}

function InlineError({ message }: { message: string }) {
  return (
    <div className="inline-error">
      <AlertCircle size={16} />
      {message}
    </div>
  );
}

function InlineSuccess({ message }: { message: string }) {
  return (
    <div className="inline-success">
      <CheckCircle2 size={16} />
      {message}
    </div>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  onMenu,
  onBack,
}: {
  title: string;
  subtitle?: string;
  onMenu: () => void;
  onBack?: () => void;
}) {
  const { t } = useI18n();
  return (
    <header className={`ios-nav-header ${onBack ? "secondary" : "primary"}`}>
      <div className="ios-nav-bar">
        <button
          type="button"
          className="ios-nav-button"
          onClick={onBack ?? onMenu}
          aria-label={onBack ? t("Back") : t("Menu")}
        >
          {onBack ? <ChevronLeft size={21} /> : <Menu size={20} />}
        </button>
        <span className="ios-nav-brand">HODL</span>
        <span className="ios-nav-balance" aria-hidden="true" />
      </div>
      <div className="ios-nav-title">
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
    </header>
  );
}

export function Dashboard({
  portfolio,
  onViewHoldings,
}: {
  portfolio: Portfolio;
  onViewHoldings: () => void;
}) {
  const { t } = useI18n();
  const currency = portfolio.baseCurrency;
  const dailyPositive = portfolio.summary.dailyGain >= 0;
  const totalPositive = portfolio.summary.unrealizedGain >= 0;
  const [range, setRange] = useState<"1M" | "6M" | "ALL">("6M");
  const history = useMemo(() => {
    if (range === "ALL" || portfolio.history.length === 0) {
      return portfolio.history;
    }
    const latest = new Date(`${portfolio.history.at(-1)?.date}T00:00:00Z`);
    const cutoff = new Date(latest);
    cutoff.setUTCMonth(cutoff.getUTCMonth() - (range === "1M" ? 1 : 6));
    const first = portfolio.history.findIndex(
      (point) => new Date(`${point.date}T00:00:00Z`) >= cutoff,
    );
    return first > 0 ? portfolio.history.slice(first - 1) : portfolio.history;
  }, [portfolio.history, range]);
  const topHoldings = useMemo(
    () =>
      [...portfolio.holdings]
        .sort((a, b) => b.marketValue - a.marketValue)
        .slice(0, 5),
    [portfolio.holdings],
  );
  return (
    <div className="stack">
      <section
        className={`hero-card ${dailyPositive ? "hero-positive" : "hero-negative"}`}
      >
        <div className="portfolio-label">
          <p>{t("Total portfolio value")}</p>
          <span>
            <i />
            {portfolio.marketPricesLive
              ? t("Live market prices")
              : t("Using last prices")}
          </span>
        </div>
        <h2>{money(portfolio.summary.totalValue, currency)}</h2>
        <div className={`hero-gain ${dailyPositive ? "positive" : "negative"}`}>
          {dailyPositive ? (
            <ArrowUpRight size={15} />
          ) : (
            <ArrowDownRight size={15} />
          )}
          {dailyPositive ? "+" : ""}
          {money(portfolio.summary.dailyGain, currency)} ·{" "}
          {percent(portfolio.summary.dailyRate)} {t("today")}
        </div>
        <HistoryChart points={history} />
        <div className="chart-ranges">
          {(["1M", "6M", "ALL"] as const).map((option) => (
            <button
              key={option}
              className={range === option ? "active" : ""}
              onClick={() => setRange(option)}
            >
              {option === "ALL" ? t("All") : option}
            </button>
          ))}
        </div>
      </section>
      <section className="metrics-grid">
        <article className="metric-card">
          <span
            className={`metric-accent ${dailyPositive ? "positive" : "negative"}`}
          />
          <p>{t("Daily gain")}</p>
          <strong className={dailyPositive ? "positive" : "negative"}>
            {dailyPositive ? "+" : ""}
            {money(portfolio.summary.dailyGain, currency)}
          </strong>
          <small className={dailyPositive ? "positive" : "negative"}>
            {percent(portfolio.summary.dailyRate)} {t("vs. yesterday")}
          </small>
        </article>
        <article className="metric-card">
          <span
            className={`metric-accent ${totalPositive ? "positive" : "negative"}`}
          />
          <p>{t("Total profit / loss")}</p>
          <strong className={totalPositive ? "positive" : "negative"}>
            {totalPositive ? "+" : ""}
            {money(portfolio.summary.unrealizedGain, currency)}
          </strong>
          <small className={totalPositive ? "positive" : "negative"}>
            {percent(portfolio.summary.unrealizedRate)} {t("current holdings")}
          </small>
        </article>
      </section>
      <section className="section-card">
        <div className="section-title">
          <h3>{t("Asset allocation")}</h3>
          <span>
            {t("{count} classes", { count: portfolio.assetAllocation.length })}
          </span>
        </div>
        <div className="allocation-list">
          {portfolio.assetAllocation.map((item) => {
            const percent = portfolio.summary.totalValue
              ? (item.value / portfolio.summary.totalValue) * 100
              : 0;
            return (
              <div className="allocation-row" key={item.name}>
                <span className="dot" style={{ background: item.color }} />
                <div>
                  <strong>{t(item.name)}</strong>
                  <div className="progress">
                    <i
                      style={{ width: `${percent}%`, background: item.color }}
                    />
                  </div>
                </div>
                <span>{percent.toFixed(1)}%</span>
              </div>
            );
          })}
          {portfolio.assetAllocation.length === 0 ? (
            <EmptyState text={t("Connect an account to view allocation")} />
          ) : null}
        </div>
      </section>
      <section className="section-card top-holdings-card">
        <div className="section-title">
          <div>
            <h3>{t("Top holdings")}</h3>
            <p>{t("Largest positions by market value")}</p>
          </div>
          {topHoldings.length ? (
            <button className="section-link" onClick={onViewHoldings}>
              {t("View all")}
              <ChevronRight size={14} />
            </button>
          ) : null}
        </div>
        <div className="top-holdings-list">
          {topHoldings.map((item, index) => {
            const gain = item.unrealizedGain;
            const rate = holdingReturnRate(item);
            const positive = (gain ?? 0) >= 0;
            return (
              <button
                className="top-holding-row"
                key={item.id}
                onClick={onViewHoldings}
              >
                <span className="holding-rank">{index + 1}</span>
                <AssetIcon symbol={item.symbol} />
                <span className="top-holding-name">
                  <strong>{item.symbol}</strong>
                  <small>{item.broker}</small>
                </span>
                <span className="top-holding-value">
                  <strong>{money(item.marketValue, item.currency)}</strong>
                  {gain === null || rate === null ? (
                    <small className="muted">{t("No cost basis")}</small>
                  ) : (
                    <small className={positive ? "positive" : "negative"}>
                      {gain > 0 ? "+" : ""}
                      {money(gain, item.currency)} · {percent(rate)}
                    </small>
                  )}
                </span>
              </button>
            );
          })}
          {topHoldings.length === 0 ? (
            <EmptyState text={t("Connect an account to view top holdings")} />
          ) : null}
        </div>
      </section>
      <section className="section-card">
        <div className="section-title">
          <h3>{t("Connection status")}</h3>
          <span>{portfolio.lastSyncLabel}</span>
        </div>
        <div className="connection-list">
          {portfolio.connections.map((item) => (
            <div key={item.broker} className="connection-row">
              <span
                className={item.connected ? "status-dot online" : "status-dot"}
              />
              <div>
                <strong>{item.broker}</strong>
                <p>{item.lastSync}</p>
              </div>
              {item.connected ? (
                <CheckCircle2 size={17} className="positive" />
              ) : (
                <span className="muted">{t(item.status)}</span>
              )}
            </div>
          ))}
          {portfolio.connections.length === 0 ? (
            <EmptyState text={t("No data sources yet")} />
          ) : null}
        </div>
      </section>
    </div>
  );
}

export function SentimentScreen({
  snapshot,
}: {
  snapshot: MarketIntelligenceSnapshot | null;
}) {
  const { locale, t } = useI18n();
  const [assetFilter, setAssetFilter] = useState<"all" | "stock" | "crypto">(
    "all",
  );
  const [selectedId, setSelectedId] = useState(snapshot?.items[0]?.id ?? "");
  const intelligenceItems = (snapshot?.items ?? []).map((item) => ({
    ...item,
    time: item.age,
    timeEn: item.age,
    titleEn: item.title,
    impactEn: item.impact,
  }));
  const visibleSignals = intelligenceItems.filter((item) => {
    if (assetFilter === "all") return true;
    return item.type === assetFilter;
  });
  const hasLiveItems =
    snapshot?.source === "marketaux" && intelligenceItems.length > 0;
  const selectedSignal =
    visibleSignals.find((item) => item.id === selectedId) ??
    visibleSignals[0] ??
    intelligenceItems[0];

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
          <EmptyState text={t("No live news for your holdings")} />
        </section>
      </div>
    );
  }

  return (
    <div className="sentiment-stack">
      <section className="sentiment-hero">
        <div className="sentiment-hero-top">
          <span className="preview-pill">{t("Live data")}</span>
          <span>{snapshot.sourceLabel}</span>
        </div>
        <div className="sentiment-pulse">
          <div className="pulse-score">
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
            <button
              type="button"
              className={`signal-row ${selectedSignal?.id === item.id ? "selected" : ""}`}
              key={item.id}
              onClick={() => setSelectedId(item.id)}
            >
              <div className={`signal-symbol ${item.tone}`}>{item.symbol}</div>
              <div className="signal-copy">
                <div className="signal-meta">
                  <span>{item.source}</span>
                  <span>{locale === "en" ? item.timeEn : item.time}</span>
                </div>
                <h3>{locale === "en" ? item.titleEn : item.title}</h3>
                <span className={`impact-pill ${item.tone}`}>
                  {locale === "en" ? item.impactEn : item.impact}
                </span>
              </div>
            </button>
          ))}
          {visibleSignals.length === 0 ? (
            <EmptyState text={t("No live news for this filter")} />
          ) : null}
        </div>
      </section>

      {selectedSignal ? (
        <section className="sentiment-section signal-detail">
          <div className="signal-detail-top">
            <span className={`impact-pill ${selectedSignal.tone}`}>
              {selectedSignal.impact}
            </span>
            <span>
              {selectedSignal.relevance}% {t("Relevance")}
            </span>
          </div>
          <div className="insight-card">
            <div className="insight-icon">
              <Radar size={18} />
            </div>
            <div>
              <p>{t("Why it matters")}</p>
              <h3>{selectedSignal.reason}</h3>
            </div>
          </div>
          <div className="signal-facts">
            <span>
              {t("Original publisher")}: {selectedSignal.source}
            </span>
            <span>
              {selectedSignal.sources} {t("Sources merged")}
            </span>
          </div>
          {selectedSignal.sourceUrl && selectedSignal.sourceUrl !== "#" ? (
            <a
              className="source-link"
              href={selectedSignal.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              {t("Open original source")} <ExternalLink size={13} />
            </a>
          ) : null}
        </section>
      ) : null}
      <p className="sentiment-disclaimer">
        {t(
          "Automated ranking is for research only and is not investment advice.",
        )}
      </p>
    </div>
  );
}

function HistoryChart({
  points,
}: {
  points: Array<{ date: string; value: number }>;
}) {
  const { t } = useI18n();
  const path = useMemo(() => {
    if (points.length < 2) return "";
    const values = points.map((point) => point.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    return points
      .map((point, index) => {
        const x = (index / (points.length - 1)) * 100;
        const y = 52 - ((point.value - min) / range) * 46;
        return `${index ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ");
  }, [points]);
  return (
    <div className="history-chart">
      {path ? (
        <svg viewBox="0 0 100 56" preserveAspectRatio="none">
          <defs>
            <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity=".22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${path} L100,56 L0,56 Z`} fill="url(#chartFill)" />
          <path
            d={path}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : (
        <div className="chart-empty">
          {t("Waiting for portfolio snapshots")}
        </div>
      )}
    </div>
  );
}

export function HoldingsList({ holdings }: { holdings: Holding[] }) {
  const { t } = useI18n();
  const [sort, setSort] = useState("value-desc");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const sorted = useMemo(
    () =>
      [...holdings].sort((a, b) => {
        if (sort === "change-desc") return b.dailyChange - a.dailyChange;
        if (sort === "return-desc")
          return (
            (holdingReturnRate(b) ?? -Infinity) -
            (holdingReturnRate(a) ?? -Infinity)
          );
        if (sort === "symbol-asc") return a.symbol.localeCompare(b.symbol);
        return b.marketValue - a.marketValue;
      }),
    [holdings, sort],
  );
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const visible = sorted.slice((page - 1) * pageSize, page * pageSize);
  return (
    <>
      <div className="list-toolbar compact-list-toolbar">
        <span className="toolbar-count">
          {t("{count} assets", { count: holdings.length })}
        </span>
        <label>
          <span>{t("Sort")}</span>
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              setPage(1);
            }}
          >
            <option value="value-desc">{t("Value: high to low")}</option>
            <option value="change-desc">
              {t("Daily change: high to low")}
            </option>
            <option value="return-desc">{t("Return: high to low")}</option>
            <option value="symbol-asc">{t("Symbol: A to Z")}</option>
          </select>
        </label>
      </div>
      <div className="holding-list">
        {visible.map((item) => {
          const dailyGain = dailyGainAmount(item.marketValue, item.dailyChange);
          const returnRate = holdingReturnRate(item);
          const dailyTone =
            item.dailyChange > 0
              ? "positive"
              : item.dailyChange < 0
                ? "negative"
                : "neutral";
          const returnTone =
            item.unrealizedGain === null || item.unrealizedGain === 0
              ? "neutral"
              : item.unrealizedGain > 0
                ? "positive"
                : "negative";
          return (
            <article className="holding-compact-card" key={item.id}>
              <header className="holding-compact-head">
                <AssetIcon symbol={item.symbol} />
                <div className="asset-main">
                  <strong>{item.symbol}</strong>
                  <p>
                    {item.name} · {item.broker}
                  </p>
                </div>
                <div className="asset-value">
                  <strong>{money(item.marketValue, item.currency)}</strong>
                  <p>{t("Position value")}</p>
                </div>
              </header>
              <div className="holding-quote-row">
                <div className="holding-market-quote">
                  <span>{t("Market price")}</span>
                  <strong className={dailyTone}>
                    {money(item.marketPrice, item.currency)}
                  </strong>
                </div>
                <div className="holding-return-quote">
                  <span>{t("Total return")}</span>
                  <div className={returnTone}>
                    <strong>
                      {item.unrealizedGain === null
                        ? "—"
                        : `${item.unrealizedGain > 0 ? "+" : ""}${money(item.unrealizedGain, item.currency)}`}
                    </strong>
                    <small>
                      {returnRate === null
                        ? t("No cost basis")
                        : percent(returnRate)}
                    </small>
                  </div>
                </div>
              </div>
              <div className="holding-compact-details">
                <div className="holding-today-detail">
                  <span>{t("Today")}</span>
                  <div className={dailyTone}>
                    <strong>
                      {dailyGain > 0 ? "+" : ""}
                      {money(dailyGain, item.currency)}
                    </strong>
                    <small>{percent(item.dailyChange)}</small>
                  </div>
                </div>
                <div>
                  <span>{t("Quantity")}</span>
                  <strong>{quantity(item.quantity)}</strong>
                </div>
                <div>
                  <span>{t("Avg. cost")}</span>
                  <strong>
                    {item.averageCost === null
                      ? "—"
                      : money(item.averageCost, item.currency)}
                  </strong>
                </div>
              </div>
            </article>
          );
        })}
        {holdings.length === 0 ? <EmptyState text={t("No holdings")} /> : null}
      </div>
      <Pagination page={page} totalPages={totalPages} onPage={setPage} />
    </>
  );
}

const assetMarks: Record<string, { mark: string; tone: string }> = {
  USD: { mark: "$", tone: "usd" },
  USDT: { mark: "₮", tone: "usdt" },
  USDC: { mark: "$", tone: "usdc" },
  BTC: { mark: "₿", tone: "btc" },
  ETH: { mark: "Ξ", tone: "eth" },
  QQQ: { mark: "Q", tone: "qqq" },
  QQQM: { mark: "Q", tone: "qqq" },
  VOO: { mark: "V", tone: "voo" },
  NVDA: { mark: "N", tone: "nvda" },
  AAPL: { mark: "A", tone: "aapl" },
};

function AssetIcon({ symbol }: { symbol: string }) {
  const normalized = symbol.toUpperCase();
  const asset = assetMarks[normalized] ?? {
    mark: normalized.slice(0, 2),
    tone: "default",
  };
  return (
    <div className={`asset-icon asset-icon-${asset.tone}`} aria-hidden="true">
      {asset.mark}
    </div>
  );
}

export function TransactionsList({
  transactions,
  page,
  totalPages,
  sort,
  onSort,
  onPage,
}: {
  transactions: Transaction[];
  page: number;
  totalPages: number;
  sort: string;
  onSort: (sort: string) => void;
  onPage: (page: number) => void;
}) {
  const { locale, t } = useI18n();
  return (
    <>
      <div className="list-toolbar">
        <label>
          <span>{t("Sort")}</span>
          <select value={sort} onChange={(event) => onSort(event.target.value)}>
            <option value="date-desc">{t("Date: newest first")}</option>
            <option value="date-asc">{t("Date: oldest first")}</option>
            <option value="amount-desc">{t("Amount: high to low")}</option>
            <option value="amount-asc">{t("Amount: low to high")}</option>
          </select>
        </label>
      </div>
      <div className="list-card">
        {transactions.map((item) => {
          const incoming = incomingTransactionTypes.has(item.type);
          const outgoing = outgoingTransactionTypes.has(item.type);
          return (
            <article className="transaction-row" key={item.id}>
              <div
                className={`transaction-icon ${incoming ? "inflow" : outgoing ? "outflow" : "neutral"}`}
                aria-hidden="true"
              >
                {incoming ? (
                  <ArrowDownRight size={18} />
                ) : outgoing ? (
                  <ArrowUpRight size={18} />
                ) : (
                  <MoreHorizontal size={18} />
                )}
              </div>
              <div className="asset-main">
                <strong>{item.symbol}</strong>
                <p>
                  {t(item.type)} · {item.broker}
                </p>
              </div>
              <div className="asset-value">
                <strong>{money(item.amount, item.currency)}</strong>
                <p>{shortDate(item.occurredAt, locale)}</p>
              </div>
            </article>
          );
        })}
        {transactions.length === 0 ? (
          <EmptyState text={t("No transactions")} />
        ) : null}
      </div>
      <Pagination page={page} totalPages={totalPages} onPage={onPage} />
    </>
  );
}

function Pagination({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  const { t } = useI18n();
  if (totalPages <= 1) return null;
  return (
    <nav
      className="pagination"
      aria-label={t("Page {page} of {total}", { page, total: totalPages })}
    >
      <button
        aria-label={t("Previous")}
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft />
      </button>
      <span>{t("Page {page} of {total}", { page, total: totalPages })}</span>
      <button
        aria-label={t("Next")}
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
      >
        <ChevronRight />
      </button>
    </nav>
  );
}

export function AccountsList({
  accounts,
  binanceConnection,
  okxConnection,
  coinbaseConnection,
  schwabConnection,
  firstradeConnection,
  busy,
  onConnectBinance,
  onConnectOkx,
  onConnectCoinbase,
  onImportFirstrade,
  onImportSchwab,
}: {
  accounts: Account[];
  binanceConnection: ApiConnection | null;
  okxConnection: ApiConnection | null;
  coinbaseConnection: ApiConnection | null;
  schwabConnection: SchwabConnection | null;
  firstradeConnection: FirstradeConnection | null;
  busy: boolean;
  onConnectBinance: (input: {
    apiKey: string;
    secretKey: string;
  }) => Promise<string>;
  onConnectOkx: (input: {
    apiKey: string;
    secretKey: string;
    passphrase: string;
  }) => Promise<string>;
  onConnectCoinbase: (input: {
    keyName: string;
    privateKey: string;
  }) => Promise<string>;
  onImportFirstrade: (
    file: File,
    confirmationToken?: string,
  ) => Promise<CsvImportResult>;
  onImportSchwab: (
    input: { positionsFile: File | null; transactionsFile: File | null },
    confirmationToken?: string,
  ) => Promise<CsvImportResult>;
}) {
  const { t } = useI18n();
  const brokerSummary = (broker: string) => {
    const matching = accounts.filter((account) => account.broker === broker);
    return {
      count: matching.length,
      amount: matching.length
        ? compactMoney(
            matching.reduce((sum, account) => sum + account.value, 0),
            matching[0]!.currency,
          )
        : compactMoney(0, accounts[0]?.currency ?? "USD"),
    };
  };
  type Provider = "binance" | "okx" | "coinbase";
  type Credentials = {
    apiKey: string;
    secretKey: string;
    passphrase: string;
    keyName: string;
    privateKey: string;
  };
  const emptyCredentials = (): Credentials => ({
    apiKey: "",
    secretKey: "",
    passphrase: "",
    keyName: "",
    privateKey: "",
  });
  const [provider, setProvider] = useState<Provider>("binance");
  const [credentials, setCredentials] = useState<Record<Provider, Credentials>>(
    {
      binance: emptyCredentials(),
      okx: emptyCredentials(),
      coinbase: emptyCredentials(),
    },
  );
  const [showSecret, setShowSecret] = useState(false);
  const [editingCredentials, setEditingCredentials] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const connections: Record<Provider, ApiConnection | null> = {
    binance: binanceConnection,
    okx: okxConnection,
    coinbase: coinbaseConnection,
  };
  const exchange = {
    binance: {
      name: "Binance",
      mark: "B",
      tone: "binance",
      description: t("Connect Binance Spot with a read-only API key"),
      url: "https://www.binance.com/en/my/settings/api-management",
      openLabel: t("Open Binance API Management"),
      returnLabel: t("Create a key in Binance, then return here to paste it"),
      steps: [
        t("Create an HMAC API key in Binance"),
        t("Enable Reading; disable trading and withdrawals"),
        t("Copy the API Key and Secret Key before leaving Binance"),
      ],
    },
    okx: {
      name: "OKX",
      mark: "OKX",
      tone: "okx",
      description: t("Connect OKX with a read-only API key"),
      url: "https://www.okx.com/account/my-api",
      openLabel: t("Open OKX API settings"),
      returnLabel: t("Create a key in OKX, then return here to paste it"),
      steps: [
        t("Create an API key and choose a Passphrase"),
        t("Enable Read only; disable Trade and Withdraw"),
        t("Copy the API Key, Secret Key and Passphrase"),
      ],
    },
    coinbase: {
      name: "Coinbase",
      mark: "C",
      tone: "coinbase",
      description: t("Connect Coinbase with a view-only API key"),
      url: "https://www.coinbase.com/settings/api",
      openLabel: t("Open Coinbase API settings"),
      returnLabel: t("Create a key in Coinbase, then return here to paste it"),
      steps: [
        t("Create an Ed25519 API key in Coinbase"),
        t("Choose View only; disable Trade and Transfer"),
        t("Copy the Key name and API secret"),
      ],
    },
  } as const;
  const active = exchange[provider];
  const connection = connections[provider];
  const configured = connection?.credentialsSaved ?? false;
  const values = credentials[provider];
  const setCredential = (name: keyof Credentials, value: string) =>
    setCredentials((current) => ({
      ...current,
      [provider]: { ...current[provider], [name]: value },
    }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    const request =
      provider === "binance"
        ? onConnectBinance({
            apiKey: values.apiKey.trim(),
            secretKey: values.secretKey.trim(),
          })
        : provider === "okx"
          ? onConnectOkx({
              apiKey: values.apiKey.trim(),
              secretKey: values.secretKey.trim(),
              passphrase: values.passphrase,
            })
          : onConnectCoinbase({
              keyName: values.keyName.trim(),
              privateKey: values.privateKey.trim(),
            });
    void request
      .then((message) => {
        setCredentials((current) => ({
          ...current,
          [provider]: emptyCredentials(),
        }));
        setFeedback({ tone: "success", message });
      })
      .catch((error: unknown) =>
        setFeedback({
          tone: "error",
          message:
            error instanceof Error
              ? error.message
              : t("Exchange connection failed."),
        }),
      );
  };
  return (
    <div className="stack accounts-stack">
      <section>
        <div className="accounts-section-title">
          <h3>{t("Crypto exchanges")}</h3>
          <span>{t("Select to configure")}</span>
        </div>
        <div className="exchange-selector">
          {(Object.keys(exchange) as Provider[]).map((item) => (
            <button
              type="button"
              disabled={busy}
              className={provider === item ? "active" : ""}
              key={item}
              onClick={() => {
                setProvider(item);
                setShowSecret(false);
                setEditingCredentials(false);
                setFeedback(null);
              }}
            >
              <span className={`exchange-mini-mark ${exchange[item].tone}`}>
                {exchange[item].mark}
              </span>
              <span className="exchange-selector-copy">
                <strong>{exchange[item].name}</strong>
                <small>{brokerSummary(exchange[item].name).amount}</small>
              </span>
              <i
                className={
                  connections[item]?.connected
                    ? "online"
                    : connections[item]?.credentialsSaved
                      ? "saved"
                      : ""
                }
              />
            </button>
          ))}
        </div>
      </section>
      <section className="section-card connection-setup-card">
        <div className="connection-setup-head">
          <div className={`exchange-mark ${active.tone}`}>{active.mark}</div>
          <div>
            <h2>{active.name}</h2>
            <p>{active.description}</p>
          </div>
          <span
            className={`connection-pill ${connection?.connected ? "online" : configured ? "saved" : ""}`}
          >
            <i />
            {connection?.connected
              ? t("Connected")
              : configured
                ? connection?.status === "ERROR"
                  ? t("Needs attention")
                  : t("Saved")
                : t("Not connected")}
          </span>
        </div>
        {connection ? (
          <div className="connection-summary">
            <span>
              {t("Last sync")}: <strong>{connection.lastSync}</strong>
            </span>
            <span>
              {t("Access")}:{" "}
              <strong>
                {connection.readOnly ? t("Read only") : t("Check permissions")}
              </strong>
            </span>
          </div>
        ) : null}
        {configured ? (
          <div className="saved-credentials-card">
            <div>
              <ShieldCheck size={17} />
              <span>
                <strong>{t("API credentials")}</strong>
                <small>{t("Encrypted and saved on the server")}</small>
              </span>
            </div>
            {connection?.lastError ? (
              <p className="connection-last-error">
                <AlertCircle size={14} />
                {t(connection.lastError)}
              </p>
            ) : null}
          </div>
        ) : null}
        <button
          type="button"
          className="binance-link"
          onClick={() =>
            void Browser.open({
              url: active.url,
              presentationStyle: "popover",
            })
          }
        >
          <span>
            <ExternalLink size={18} />
            <span>
              <strong>{active.openLabel}</strong>
              <small>{active.returnLabel}</small>
            </span>
          </span>
          <ChevronRight size={18} />
        </button>
        <div
          className={`connection-steps ${configured && !editingCredentials ? "compact" : ""}`}
        >
          {active.steps.map((step, index) => (
            <div key={step}>
              <span>{index + 1}</span>
              <p>{step}</p>
            </div>
          ))}
        </div>
        {configured && !editingCredentials ? (
          <button
            type="button"
            className="replace-credentials-button"
            onClick={() => setEditingCredentials(true)}
          >
            {t("Replace API credentials")}
          </button>
        ) : (
          <form className="connection-form" onSubmit={submit}>
            {provider === "coinbase" ? (
              <>
                <label>
                  <span>{t("Key name")}</span>
                  <input
                    value={values.keyName}
                    onChange={(event) =>
                      setCredential("keyName", event.target.value)
                    }
                    maxLength={255}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="off"
                    placeholder="organizations/…/apiKeys/…"
                    required
                  />
                </label>
                <label>
                  <span>{t("API secret")}</span>
                  <div className="secret-input textarea-secret">
                    <textarea
                      className={showSecret ? "" : "masked"}
                      value={values.privateKey}
                      onChange={(event) =>
                        setCredential("privateKey", event.target.value)
                      }
                      minLength={40}
                      maxLength={10000}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      autoComplete="off"
                      placeholder={t(
                        "Paste the Ed25519 Base64 secret or ECDSA private key",
                      )}
                      required
                    />
                    <SecretToggle
                      visible={showSecret}
                      onToggle={() => setShowSecret((value) => !value)}
                    />
                  </div>
                </label>
              </>
            ) : (
              <>
                <label>
                  <span>{t("API Key")}</span>
                  <input
                    value={values.apiKey}
                    onChange={(event) =>
                      setCredential("apiKey", event.target.value)
                    }
                    minLength={provider === "binance" ? 16 : 8}
                    maxLength={255}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="off"
                    placeholder={t("Paste API Key")}
                    required
                  />
                </label>
                <label>
                  <span>{t("Secret Key")}</span>
                  <div className="secret-input">
                    <input
                      type={showSecret ? "text" : "password"}
                      value={values.secretKey}
                      onChange={(event) =>
                        setCredential("secretKey", event.target.value)
                      }
                      minLength={provider === "binance" ? 16 : 8}
                      maxLength={255}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      autoComplete="new-password"
                      placeholder={t("Paste Secret Key")}
                      required
                    />
                    <SecretToggle
                      visible={showSecret}
                      onToggle={() => setShowSecret((value) => !value)}
                    />
                  </div>
                </label>
                {provider === "okx" ? (
                  <label>
                    <span>{t("Passphrase")}</span>
                    <input
                      type="password"
                      value={values.passphrase}
                      onChange={(event) =>
                        setCredential("passphrase", event.target.value)
                      }
                      maxLength={255}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      autoComplete="new-password"
                      placeholder={t("Passphrase chosen when creating the key")}
                      required
                    />
                  </label>
                ) : null}
              </>
            )}
            <div className="credential-security-note">
              <ShieldCheck size={17} />
              <p>
                {t(
                  "Keys are encrypted before storage. HODL never displays your Secret Key again.",
                )}
              </p>
            </div>
            {feedback ? (
              <div className={`connection-feedback ${feedback.tone}`}>
                {feedback.tone === "success" ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <AlertCircle size={16} />
                )}
                <span>{feedback.message}</span>
              </div>
            ) : null}
            <button className="connect-button" disabled={busy} type="submit">
              {busy ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <LockKeyhole size={16} />
              )}
              {connection?.credentialsSaved
                ? t("Update and sync")
                : t("Encrypt, connect and sync")}
            </button>
          </form>
        )}
      </section>
      <section>
        <div className="accounts-section-title">
          <h3>{t("Stock brokers")}</h3>
          <span>{t("Official websites")}</span>
        </div>
        <div className="broker-link-list">
          <StockBrokerImportCard
            kind="schwab"
            name="Charles Schwab"
            mark="S"
            description={t("Import positions, transactions, or both")}
            status={
              schwabConnection?.authorized
                ? t("Authorized")
                : schwabConnection?.csvImported
                  ? t("CSV imported")
                  : t("Not connected")
            }
            configured={Boolean(
              schwabConnection?.authorized || schwabConnection?.csvImported,
            )}
            amount={brokerSummary("Schwab").amount}
            busy={busy}
            onImport={onImportSchwab}
          />
          <StockBrokerImportCard
            kind="firstrade"
            name="Firstrade"
            mark="FT"
            description={t("Export the official account-history CSV")}
            status={
              firstradeConnection?.connected ? t("Imported") : t("Not imported")
            }
            configured={firstradeConnection?.connected ?? false}
            amount={brokerSummary("Firstrade").amount}
            busy={busy}
            onImport={onImportFirstrade}
          />
        </div>
      </section>
    </div>
  );
}

function SecretToggle({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      aria-label={visible ? t("Hide secret") : t("Show secret")}
      onClick={onToggle}
    >
      {visible ? <EyeOff size={17} /> : <Eye size={17} />}
    </button>
  );
}

type StockBrokerImportCardProps = {
  name: string;
  mark: string;
  description: string;
  status: string;
  configured: boolean;
  amount: string;
  busy: boolean;
} & (
  | {
      kind: "schwab";
      onImport: (
        input: { positionsFile: File | null; transactionsFile: File | null },
        confirmationToken?: string,
      ) => Promise<CsvImportResult>;
    }
  | {
      kind: "firstrade";
      onImport: (
        file: File,
        confirmationToken?: string,
      ) => Promise<CsvImportResult>;
    }
);

function StockBrokerImportCard(props: StockBrokerImportCardProps) {
  const { name, mark, description, status, configured, amount, busy } = props;
  const { t } = useI18n();
  const [positionsFile, setPositionsFile] = useState<File | null>(null);
  const [transactionsFile, setTransactionsFile] = useState<File | null>(null);
  const [firstradeFile, setFirstradeFile] = useState<File | null>(null);
  const [result, setResult] = useState<CsvImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const hasFiles =
    props.kind === "schwab"
      ? Boolean(positionsFile || transactionsFile)
      : Boolean(firstradeFile);
  const importFiles = (confirmationToken?: string) => {
    setImportError(null);
    const request =
      props.kind === "schwab"
        ? props.onImport({ positionsFile, transactionsFile }, confirmationToken)
        : firstradeFile
          ? props.onImport(firstradeFile, confirmationToken)
          : null;
    if (!request) return;
    void request
      .then((nextResult) => {
        setResult(nextResult);
        if (nextResult.status === "success") {
          setPositionsFile(null);
          setTransactionsFile(null);
          setFirstradeFile(null);
        }
      })
      .catch((error: unknown) =>
        setImportError(
          error instanceof Error ? error.message : t("CSV import failed."),
        ),
      );
  };
  const selectFile = (
    setter: (file: File | null) => void,
    file: File | null,
  ) => {
    setter(file);
    setResult(null);
    setImportError(null);
  };
  return (
    <article className="stock-import-card">
      <div className="stock-import-head">
        <span className="broker-website-mark">{mark}</span>
        <span>
          <strong>{name}</strong>
          <small>{description}</small>
        </span>
        <span className="stock-import-value">
          <strong>{amount}</strong>
          <small className={configured ? "online" : ""}>
            <i /> {status}
          </small>
        </span>
      </div>
      <div className="stock-export-actions">
        {props.kind === "schwab" ? (
          <>
            <button
              type="button"
              onClick={() =>
                void Browser.open({
                  url: "https://client.schwab.com/app/accounts/positions/#/",
                  presentationStyle: "popover",
                })
              }
            >
              {t("Export positions")} <ExternalLink size={13} />
            </button>
            <button
              type="button"
              onClick={() =>
                void Browser.open({
                  url: "https://client.schwab.com/app/accounts/history/#/",
                  presentationStyle: "popover",
                })
              }
            >
              {t("Export transactions")} <ExternalLink size={13} />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() =>
              void Browser.open({
                url: "https://invest.firstrade.com/app/content/myaccount/taxcenter?h=overview&l=tax_download",
                presentationStyle: "popover",
              })
            }
          >
            {t("Open Firstrade export")} <ExternalLink size={13} />
          </button>
        )}
      </div>
      <div className="stock-file-list">
        {props.kind === "schwab" ? (
          <>
            <CsvFilePicker
              label={t("Positions CSV")}
              file={positionsFile}
              onSelect={(file) => selectFile(setPositionsFile, file)}
            />
            <CsvFilePicker
              label={t("Transactions CSV")}
              file={transactionsFile}
              onSelect={(file) => selectFile(setTransactionsFile, file)}
            />
          </>
        ) : (
          <CsvFilePicker
            label={t("Account history CSV")}
            file={firstradeFile}
            onSelect={(file) => selectFile(setFirstradeFile, file)}
          />
        )}
      </div>
      {result || importError ? (
        <div
          className={`csv-import-result ${result?.status === "success" ? "success" : importError ? "error" : "preview"}`}
        >
          <strong>{importError ?? t(result?.message ?? "")}</strong>
          {result?.previewLines?.length ? (
            <ul>
              {result.previewLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <button
        type="button"
        className="stock-import-button"
        disabled={!hasFiles || busy}
        onClick={() => importFiles(result?.confirmationToken)}
      >
        {busy ? (
          <LoaderCircle className="spin" size={15} />
        ) : result?.status === "preview" ? (
          <CheckCircle2 size={15} />
        ) : (
          <UploadCloud size={15} />
        )}
        {result?.status === "preview"
          ? t("Confirm import")
          : t("Preview and import CSV")}
      </button>
    </article>
  );
}

function CsvFilePicker({
  label,
  file,
  onSelect,
}: {
  label: string;
  file: File | null;
  onSelect: (file: File | null) => void;
}) {
  return (
    <label className="csv-file-picker">
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={(event) => onSelect(event.target.files?.[0] ?? null)}
      />
      <FileSpreadsheet size={17} />
      <span>
        <strong>{file?.name ?? label}</strong>
        <small>
          {file ? `${(file.size / 1024).toFixed(1)} KB` : "CSV · Max 5 MB"}
        </small>
      </span>
      <UploadCloud size={15} />
    </label>
  );
}

export function SettingsScreen({
  user,
  busy,
  onChangePassword,
  onStartMfa,
  onConfirmMfa,
  onDisableMfa,
  onSavePreferences,
  onLogout,
}: {
  user: User;
  busy: boolean;
  onChangePassword: (input: {
    currentPassword?: string;
    password: string;
    confirmPassword: string;
  }) => Promise<string>;
  onStartMfa: () => Promise<{
    message: string;
    qrCodeDataUrl: string;
    manualKey: string;
    setupUri: string;
  }>;
  onConfirmMfa: (code: string) => Promise<{
    message: string;
    recoveryCodes: string[];
  }>;
  onDisableMfa: (code: string) => Promise<string>;
  onSavePreferences: (input: {
    baseCurrency: Currency;
    hideSmallBalances: boolean;
  }) => Promise<void>;
  onLogout: () => void;
}) {
  const { t } = useI18n();
  const [currency, setCurrency] = useState<Currency>(user.baseCurrency);
  const [hideSmall, setHideSmall] = useState(user.hideSmallBalances);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saved" | "error">(
    "idle",
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [mfaSetup, setMfaSetup] = useState<{
    qrCodeDataUrl: string;
    manualKey: string;
    setupUri: string;
  } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaFeedback, setMfaFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  return (
    <div className="stack profile-stack">
      <section className="profile-card settings-profile-card">
        <div className="avatar">
          {(user.name || user.email).slice(0, 2).toUpperCase()}
        </div>
        <div>
          <h2>{user.name || "HODL Investor"}</h2>
          <p>{user.email}</p>
        </div>
      </section>
      <section className="section-card preference-card">
        <div className="section-title">
          <div>
            <h3>{t("Portfolio preferences")}</h3>
            <p>
              {t("Choose how HODL displays and calculates your portfolio.")}
            </p>
          </div>
        </div>
        <label className="preference-field">
          <span>{t("Base currency")}</span>
          <select
            value={currency}
            onChange={(event) => setCurrency(event.target.value as Currency)}
          >
            <option value="USD">USD — {t("US Dollar")}</option>
            <option value="HKD">HKD — {t("Hong Kong Dollar")}</option>
            <option value="CNY">CNY — {t("Chinese Yuan")}</option>
            <option value="USDT">USDT — {t("Tether")}</option>
          </select>
          <small>
            {t("Portfolio values use the latest available reference rate.")}
          </small>
        </label>
        <label className="preference-toggle">
          <div>
            <strong>{t("Hide balances below $1")}</strong>
            <p>{t("Hide small positions without deleting imported data.")}</p>
          </div>
          <input
            type="checkbox"
            checked={hideSmall}
            onChange={(event) => setHideSmall(event.target.checked)}
          />
        </label>
        <div className="preference-actions">
          <span className={saveStatus === "error" ? "negative" : "muted"}>
            {saveStatus === "saved"
              ? t("Portfolio preferences saved.")
              : saveStatus === "error"
                ? t("Display preference could not be saved.")
                : t("Negative-value positions are always hidden.")}
          </span>
          <button
            className="save-button"
            disabled={busy}
            onClick={() => {
              setSaveStatus("idle");
              void onSavePreferences({
                baseCurrency: currency,
                hideSmallBalances: hideSmall,
              })
                .then(() => setSaveStatus("saved"))
                .catch(() => setSaveStatus("error"));
            }}
          >
            {busy ? <LoaderCircle className="spin" size={14} /> : null}
            {t("Save changes")}
          </button>
        </div>
      </section>
      <section className="section-card mobile-security-card">
        <div className="security-card-head">
          <span className="security-card-icon">
            <LockKeyhole size={17} />
          </span>
          <div>
            <h3>{t(user.hasPassword ? "Change password" : "Add password")}</h3>
            <p>{t("Use at least 12 characters for your new password.")}</p>
          </div>
        </div>
        <form
          className="mobile-security-form"
          onSubmit={(event) => {
            event.preventDefault();
            setPasswordFeedback(null);
            void onChangePassword({
              currentPassword: user.hasPassword ? currentPassword : undefined,
              password: newPassword,
              confirmPassword,
            })
              .then((message) => {
                setPasswordFeedback({ tone: "success", message });
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
              })
              .catch((changeError: unknown) =>
                setPasswordFeedback({
                  tone: "error",
                  message:
                    changeError instanceof Error
                      ? changeError.message
                      : "Password could not be saved. Please try again.",
                }),
              );
          }}
        >
          {user.hasPassword ? (
            <label>
              <span>{t("Current password")}</span>
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
            </label>
          ) : null}
          <label>
            <span>{t("New password")}</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
            />
          </label>
          <label>
            <span>{t("Confirm new password")}</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </label>
          {passwordFeedback ? (
            <p className={`security-feedback ${passwordFeedback.tone}`}>
              {t(passwordFeedback.message)}
            </p>
          ) : null}
          <button className="security-primary-button" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={14} /> : null}
            {t(user.hasPassword ? "Change password" : "Add password")}
          </button>
        </form>
      </section>
      <section className="section-card mobile-security-card">
        <div className="security-card-head">
          <span className="security-card-icon">
            <ShieldCheck size={17} />
          </span>
          <div>
            <h3>{t("Authenticator MFA")}</h3>
            <p>
              {t(
                user.mfaEnabled
                  ? "MFA is enabled for this account."
                  : "Require a code from your authenticator when signing in.",
              )}
            </p>
          </div>
          <span className={`security-status ${user.mfaEnabled ? "on" : ""}`}>
            {t(user.mfaEnabled ? "Enabled" : "Off")}
          </span>
        </div>
        {user.mfaEnabled ? (
          <form
            className="mobile-security-form"
            onSubmit={(event) => {
              event.preventDefault();
              setMfaFeedback(null);
              void onDisableMfa(mfaCode)
                .then((message) => {
                  setMfaFeedback({ tone: "success", message });
                  setMfaCode("");
                })
                .catch((disableError: unknown) =>
                  setMfaFeedback({
                    tone: "error",
                    message:
                      disableError instanceof Error
                        ? disableError.message
                        : "MFA could not be disabled.",
                  }),
                );
            }}
          >
            <label>
              <span>{t("Current MFA or recovery code")}</span>
              <input
                value={mfaCode}
                onChange={(event) => setMfaCode(event.target.value)}
                autoComplete="one-time-code"
                required
              />
            </label>
            {mfaFeedback ? (
              <p className={`security-feedback ${mfaFeedback.tone}`}>
                {t(mfaFeedback.message)}
              </p>
            ) : null}
            <button className="security-danger-button" disabled={busy}>
              {t("Disable MFA")}
            </button>
          </form>
        ) : mfaSetup ? (
          <div className="mfa-mobile-setup">
            <img
              src={mfaSetup.qrCodeDataUrl}
              alt={t("HODL MFA setup QR code")}
            />
            <p>{t("Scan with an authenticator app, or copy the setup key.")}</p>
            <code>{mfaSetup.manualKey}</code>
            <form
              className="mobile-security-form"
              onSubmit={(event) => {
                event.preventDefault();
                setMfaFeedback(null);
                void onConfirmMfa(mfaCode)
                  .then((response) => {
                    setRecoveryCodes(response.recoveryCodes);
                    setMfaSetup(null);
                    setMfaCode("");
                    setMfaFeedback({
                      tone: "success",
                      message: response.message,
                    });
                  })
                  .catch((confirmError: unknown) =>
                    setMfaFeedback({
                      tone: "error",
                      message:
                        confirmError instanceof Error
                          ? confirmError.message
                          : "MFA could not be enabled.",
                    }),
                  );
              }}
            >
              <label>
                <span>{t("6-digit authenticator code")}</span>
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={mfaCode}
                  onChange={(event) => setMfaCode(event.target.value)}
                  required
                />
              </label>
              {mfaFeedback ? (
                <p className={`security-feedback ${mfaFeedback.tone}`}>
                  {t(mfaFeedback.message)}
                </p>
              ) : null}
              <button className="security-primary-button" disabled={busy}>
                {t("Verify and enable MFA")}
              </button>
            </form>
          </div>
        ) : (
          <button
            type="button"
            className="security-secondary-button"
            disabled={busy}
            onClick={() => {
              setMfaFeedback(null);
              void onStartMfa()
                .then((setup) => setMfaSetup(setup))
                .catch((setupError: unknown) =>
                  setMfaFeedback({
                    tone: "error",
                    message:
                      setupError instanceof Error
                        ? setupError.message
                        : "MFA setup could not be started.",
                  }),
                );
            }}
          >
            {busy ? <LoaderCircle className="spin" size={14} /> : null}
            {t("Set up MFA")}
          </button>
        )}
        {recoveryCodes.length ? (
          <div className="mfa-recovery-codes">
            <strong>{t("Save these recovery codes now")}</strong>
            <div>
              {recoveryCodes.map((code) => (
                <code key={code}>{code}</code>
              ))}
            </div>
          </div>
        ) : null}
        {!user.mfaEnabled && !mfaSetup && mfaFeedback ? (
          <p className={`security-feedback ${mfaFeedback.tone}`}>
            {t(mfaFeedback.message)}
          </p>
        ) : null}
      </section>
      <button className="logout-button" onClick={onLogout}>
        {t("Sign out")}
      </button>
      <button
        type="button"
        className="legal-source-link"
        onClick={() =>
          void Browser.open({
            url: "https://github.com/hodl-board/HODL",
            presentationStyle: "popover",
          })
        }
      >
        {t("View source code")} <ExternalLink size={11} />
      </button>
      <p className="legal-copy">
        {t(
          "HODL provides portfolio analytics, does not execute trades, and is not investment advice.",
        )}
      </p>
    </div>
  );
}

export function SideMenu({
  open,
  dragProgress,
  user,
  appearance,
  onAppearanceChange,
  onClose,
  onNavigate,
}: {
  open: boolean;
  dragProgress: number | null;
  user: User;
  appearance: AppearancePreference;
  onAppearanceChange: (appearance: AppearancePreference) => void;
  onClose: () => void;
  onNavigate: (destination: "settings") => void;
}) {
  const { locale, setLocale, t } = useI18n();
  const progress = dragProgress ?? (open ? 1 : 0);
  return (
    <div
      className={`menu-layer ${open ? "open" : ""} ${dragProgress !== null ? "dragging" : ""}`}
      style={
        {
          "--menu-progress": progress,
          "--menu-translate": `${(progress - 1) * 100}%`,
        } as CSSProperties
      }
      aria-hidden={progress === 0}
    >
      <button
        className="menu-backdrop"
        onClick={onClose}
        aria-label={t("Close")}
      />
      <aside className="side-menu" aria-label={t("Menu")}>
        <div className="menu-head">
          <div className="brand-lockup">
            <BrandMark />
            <span>HODL</span>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label={t("Close")}
          >
            <X size={18} />
          </button>
        </div>
        <div className="menu-user">
          <div className="menu-avatar">
            {(user.name || user.email).slice(0, 2).toUpperCase()}
          </div>
          <div>
            <strong>{user.name || "HODL Investor"}</strong>
            <span>{user.email}</span>
          </div>
        </div>
        <nav className="menu-nav">
          <button onClick={() => onNavigate("settings")}>
            <Settings size={19} />
            <span>{t("Settings")}</span>
            <ChevronRight size={16} />
          </button>
        </nav>
        <div className="menu-preferences">
          <div className="menu-preference-row">
            <span>{t("Appearance")}</span>
            <div className="appearance-picker">
              {(
                [
                  ["system", t("System"), Monitor],
                  ["light", t("Light"), Sun],
                  ["dark", t("Dark"), Moon],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  type="button"
                  key={value}
                  className={appearance === value ? "active" : ""}
                  onClick={() => onAppearanceChange(value)}
                  aria-label={label}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="menu-preference-row">
            <span>{t("Language")}</span>
            <div className="language-picker">
              <button
                type="button"
                className={locale === "zh-CN" ? "active" : ""}
                onClick={() => setLocale("zh-CN")}
              >
                中文
              </button>
              <button
                type="button"
                className={locale === "en" ? "active" : ""}
                onClick={() => setLocale("en")}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="empty-state">
      <p>{text}</p>
    </div>
  );
}

export function PageLoading({
  section,
}: {
  section: "overview" | "holdings" | "sentiment" | "transactions" | "accounts";
}) {
  const { t } = useI18n();
  return (
    <section
      className={`page-loading-card page-loading-${section}`}
      aria-live="polite"
    >
      <div className="page-loading-head">
        <span className="page-loading-spinner" aria-hidden="true" />
        <div>
          <strong>{t("Loading…")}</strong>
          <span>{t("Syncing your latest portfolio data")}</span>
        </div>
      </div>
      <div className="page-loading-skeleton" aria-hidden="true">
        {section === "overview" ? (
          <>
            <div className="skeleton-hero">
              <i />
              <b />
              <span />
            </div>
            <div className="skeleton-metrics">
              <div />
              <div />
            </div>
            <div className="skeleton-section" />
          </>
        ) : section === "holdings" ? (
          <div className="skeleton-holdings">
            {["one", "two", "three"].map((key) => (
              <div className="skeleton-holding-card" key={key}>
                <header>
                  <i />
                  <span />
                  <b />
                </header>
                <main>
                  <span />
                  <span />
                </main>
                <footer>
                  <i />
                  <i />
                  <i />
                </footer>
              </div>
            ))}
          </div>
        ) : section === "transactions" ? (
          <div className="skeleton-transaction-list">
            {["one", "two", "three", "four"].map((key) => (
              <div key={key}>
                <i />
                <span />
                <b />
              </div>
            ))}
          </div>
        ) : section === "accounts" ? (
          <div className="skeleton-accounts">
            {["one", "two", "three", "four"].map((key) => (
              <div key={key}>
                <i />
                <span />
                <b />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="skeleton-intelligence-hero" />
            <div className="skeleton-news-list">
              <div />
              <div />
              <div />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
