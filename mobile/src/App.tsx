import { App as CapacitorApp } from "@capacitor/app";
import { SocialLogin } from "@capgo/capacitor-social-login";
import {
  ChartNoAxesCombined,
  Landmark,
  ListRestart,
  Radar,
  WalletCards,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { api, ApiError, type SocialProviderConfiguration } from "./api";
import { useAppearance } from "./appearance";
import {
  AccountsList,
  Dashboard,
  HoldingsList,
  PageLoading,
  LoadingScreen,
  LoginScreen,
  MfaScreen,
  RegisterScreen,
  ScreenHeader,
  SettingsScreen,
  SideMenu,
  TransactionsList,
} from "./screens";
import { useI18n } from "./i18n-context";
import type {
  Account,
  ApiConnection,
  FirstradeConnection,
  Holding,
  MarketIntelligenceSnapshot,
  Portfolio,
  SchwabConnection,
  Transaction,
  User,
} from "./types";

type Tab =
  | "overview"
  | "holdings"
  | "sentiment"
  | "transactions"
  | "accounts"
  | "settings";
type MainTab = Exclude<Tab, "settings">;
type AuthState = "restoring" | "signed-out" | "mfa" | "signed-in";
type AuthMode = "login" | "register";

const importSentimentScreen = () => import("./sentiment-screen");
const LazySentimentScreen = lazy(() =>
  importSentimentScreen().then((module) => ({
    default: module.SentimentScreen,
  })),
);

const errorMessages: Record<string, string> = {
  INVALID_CREDENTIALS:
    "Email or password is incorrect, or the email is not verified.",
  RATE_LIMITED: "Too many attempts. Try again later.",
  INVALID_MFA_CODE: "The authentication or recovery code is incorrect.",
  MFA_LOCKED: "Too many verification failures. Try again later.",
  INVALID_OR_EXPIRED_MFA_TICKET: "Verification expired. Sign in again.",
  UNAUTHORIZED: "Your session expired. Sign in again.",
  INVALID_REQUEST: "Check the email format and entered information.",
  EMAIL_ALREADY_EXISTS: "This email is already registered.",
  REGISTRATION_NOT_CONFIGURED: "Registration is temporarily unavailable.",
  REGISTRATION_FAILED: "Registration failed. Try again later.",
  SOCIAL_PROVIDER_NOT_CONFIGURED:
    "Social sign-in is not configured for this app yet.",
  SOCIAL_EMAIL_NOT_VERIFIED:
    "The email returned by the login provider is not verified.",
  INVALID_SOCIAL_IDENTITY: "Google or Apple could not verify this account.",
  SOCIAL_TOKEN_EXPIRED: "Google sign-in expired. Please try again.",
  SOCIAL_TOKEN_AUDIENCE_MISMATCH:
    "This Google login is linked to a different app client.",
  SOCIAL_TOKEN_ISSUER_MISMATCH:
    "Google returned an identity from an unexpected issuer.",
  SOCIAL_LOGIN_FAILED: "Google or Apple could not verify this account.",
};

function messageFor(error: unknown, t: (key: string) => string) {
  if (error instanceof ApiError) {
    if (error.detail) return t(error.detail);
    return t(errorMessages[error.code] ?? "Request failed. Try again later.");
  }
  if (error instanceof Error && errorMessages[error.message]) {
    return t(errorMessages[error.message]);
  }
  return t("Cannot connect to HODL. Check the network and server address.");
}

export default function App() {
  const { t } = useI18n();
  const { preference: appearance, setPreference: setAppearance } =
    useAppearance();
  const [authState, setAuthState] = useState<AuthState>("restoring");
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [socialProviders, setSocialProviders] =
    useState<SocialProviderConfiguration | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [mfaTicket, setMfaTicket] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [lastMainTab, setLastMainTab] = useState<MainTab>("overview");
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [sentiment, setSentiment] = useState<MarketIntelligenceSnapshot | null>(
    null,
  );
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionPages, setTransactionPages] = useState(1);
  const [transactionSort, setTransactionSort] = useState("date-desc");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [binanceConnection, setBinanceConnection] =
    useState<ApiConnection | null>(null);
  const [okxConnection, setOkxConnection] = useState<ApiConnection | null>(
    null,
  );
  const [coinbaseConnection, setCoinbaseConnection] =
    useState<ApiConnection | null>(null);
  const [schwabConnection, setSchwabConnection] =
    useState<SchwabConnection | null>(null);
  const [firstradeConnection, setFirstradeConnection] =
    useState<FirstradeConnection | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loadingTabs, setLoadingTabs] = useState<
    Partial<Record<MainTab, boolean>>
  >({});
  const [loadedTabs, setLoadedTabs] = useState<
    Partial<Record<MainTab, boolean>>
  >({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menuDragProgress, setMenuDragProgress] = useState<number | null>(null);
  const swipeStart = useRef<{
    x: number;
    y: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    progress: number;
    startProgress: number;
    horizontal: boolean | null;
  } | null>(null);

  const endSession = useCallback(() => {
    setAuthState("signed-out");
    setAuthMode("login");
    setAuthNotice(null);
    setUser(null);
    setPortfolio(null);
    setSentiment(null);
    setHoldings([]);
    setTransactions([]);
    setAccounts([]);
    setBinanceConnection(null);
    setOkxConnection(null);
    setCoinbaseConnection(null);
    setSchwabConnection(null);
    setFirstradeConnection(null);
    setLoadingTabs({});
    setLoadedTabs({});
  }, []);

  const loadUser = useCallback(async () => {
    const response = await api.me();
    setUser(response.user);
    setAuthState("signed-in");
  }, []);

  const loadTab = useCallback(
    async (
      activeTab: Tab,
      page = 1,
      sort = "date-desc",
      options: { background?: boolean } = {},
    ) => {
      if (activeTab === "settings") return;
      setLoadingTabs((current) => ({ ...current, [activeTab]: true }));
      if (!options.background) setError(null);
      try {
        if (activeTab === "overview") {
          setPortfolio((await api.portfolio()).portfolio);
        } else if (activeTab === "holdings") {
          setHoldings((await api.holdings()).holdings);
        } else if (activeTab === "sentiment") {
          setSentiment((await api.sentiment()).sentiment);
        } else if (activeTab === "transactions") {
          const response = await api.transactions(page, sort);
          setTransactions(response.transactions);
          setTransactionPage(response.page);
          setTransactionPages(response.totalPages);
        } else if (activeTab === "accounts") {
          const response = await api.accounts();
          setAccounts(response.accounts);
          setBinanceConnection(response.binanceConnection);
          setOkxConnection(response.okxConnection);
          setCoinbaseConnection(response.coinbaseConnection);
          setSchwabConnection(response.schwabConnection);
          setFirstradeConnection(response.firstradeConnection);
        }
        setLoadedTabs((current) => ({ ...current, [activeTab]: true }));
      } catch (requestError) {
        if (requestError instanceof ApiError && requestError.status === 401) {
          endSession();
        } else if (!options.background) {
          setError(messageFor(requestError, t));
        }
      } finally {
        setLoadingTabs((current) => ({ ...current, [activeTab]: false }));
      }
    },
    [endSession, t],
  );

  const loadInitialData = useCallback(async () => {
    void importSentimentScreen();
    void Promise.allSettled([
      loadTab("holdings", 1, "date-desc", { background: true }),
      loadTab("sentiment", 1, "date-desc", { background: true }),
      loadTab("transactions", 1, "date-desc", { background: true }),
      loadTab("accounts", 1, "date-desc", { background: true }),
    ]);
    await loadTab("overview");
  }, [loadTab]);

  useEffect(() => {
    void api
      .socialProviders()
      .then(async ({ providers }) => {
        if (!providers.google.enabled && !providers.apple.enabled) return;
        await SocialLogin.initialize({
          ...(providers.google.enabled &&
          providers.google.iosClientId &&
          providers.google.serverClientId
            ? {
                google: {
                  iOSClientId: providers.google.iosClientId,
                  iOSServerClientId: providers.google.serverClientId,
                  mode: "online" as const,
                },
              }
            : {}),
          ...(providers.apple.enabled
            ? { apple: { clientId: providers.apple.clientId } }
            : {}),
        });
        setSocialProviders(providers);
      })
      .catch(() => {
        // Password sign-in remains available if provider discovery fails.
      });
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        if (!(await api.restoreSession())) return setAuthState("signed-out");
        await loadUser();
        await loadInitialData();
      } catch {
        setAuthState("signed-out");
      }
    })();
  }, [loadInitialData, loadUser]);

  useEffect(() => {
    const listener = CapacitorApp.addListener(
      "appStateChange",
      ({ isActive }) => {
        if (isActive && authState === "signed-in") {
          void loadTab(
            tab,
            tab === "transactions" ? transactionPage : 1,
            transactionSort,
          );
        }
      },
    );
    return () => {
      void listener.then((handle) => handle.remove());
    };
  }, [authState, loadTab, tab, transactionPage, transactionSort]);

  useEffect(() => {
    if (authState !== "signed-in" || tab !== "accounts") return;
    const refresh = () => {
      void api
        .accounts()
        .then((response) => {
          setAccounts(response.accounts);
          setBinanceConnection(response.binanceConnection);
          setOkxConnection(response.okxConnection);
          setCoinbaseConnection(response.coinbaseConnection);
          setSchwabConnection(response.schwabConnection);
          setFirstradeConnection(response.firstradeConnection);
        })
        .catch(() => {
          // Keep the last valid values and retry on the next interval.
        });
    };
    const intervalId = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(intervalId);
  }, [authState, tab]);

  useEffect(() => {
    if (authState !== "signed-in") return;
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      swipeStart.current = {
        x: touch.clientX,
        y: touch.clientY,
        lastX: touch.clientX,
        lastTime: performance.now(),
        velocityX: 0,
        progress: menuOpen ? 1 : 0,
        startProgress: menuOpen ? 1 : 0,
        horizontal: null,
      };
    };
    const onTouchMove = (event: TouchEvent) => {
      const gesture = swipeStart.current;
      const touch = event.touches[0];
      if (!gesture || !touch) return;
      const horizontalDistance = touch.clientX - gesture.x;
      const verticalDistance = touch.clientY - gesture.y;
      if (gesture.horizontal === null) {
        if (
          Math.abs(horizontalDistance) < 8 &&
          Math.abs(verticalDistance) < 8
        ) {
          return;
        }
        gesture.horizontal =
          Math.abs(horizontalDistance) > Math.abs(verticalDistance) * 1.15;
      }
      if (!gesture.horizontal) return;
      event.preventDefault();
      const now = performance.now();
      const elapsed = Math.max(now - gesture.lastTime, 1);
      gesture.velocityX = (touch.clientX - gesture.lastX) / elapsed;
      gesture.lastX = touch.clientX;
      gesture.lastTime = now;
      const menuWidth = Math.min(window.innerWidth * 0.86, 352);
      gesture.progress = Math.max(
        0,
        Math.min(1, gesture.startProgress + horizontalDistance / menuWidth),
      );
      setMenuDragProgress(gesture.progress);
    };
    const finishSwipe = () => {
      const gesture = swipeStart.current;
      swipeStart.current = null;
      if (!gesture?.horizontal) {
        setMenuDragProgress(null);
        return;
      }
      const shouldOpen =
        gesture.velocityX > 0.35 ||
        (gesture.velocityX >= -0.35 && gesture.progress >= 0.42);
      setMenuOpen(shouldOpen);
      setMenuDragProgress(null);
    };
    window.addEventListener("touchstart", onTouchStart, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchmove", onTouchMove, {
      capture: true,
      passive: false,
    });
    window.addEventListener("touchend", finishSwipe, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchcancel", finishSwipe, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener("touchstart", onTouchStart, true);
      window.removeEventListener("touchmove", onTouchMove, true);
      window.removeEventListener("touchend", finishSwipe, true);
      window.removeEventListener("touchcancel", finishSwipe, true);
    };
  }, [authState, menuOpen]);

  if (authState === "restoring") return <LoadingScreen />;
  if (authState === "signed-out") {
    if (authMode === "register") {
      return (
        <RegisterScreen
          busy={busy}
          error={error}
          onBack={() => {
            setAuthMode("login");
            setError(null);
          }}
          onRegister={async (input) => {
            setBusy(true);
            setError(null);
            try {
              await api.register(input);
              setAuthNotice(
                t(
                  "Account created. Verify your email, then return to sign in.",
                ),
              );
              setAuthMode("login");
            } catch (registrationError) {
              setError(messageFor(registrationError, t));
            } finally {
              setBusy(false);
            }
          }}
        />
      );
    }
    return (
      <LoginScreen
        busy={busy}
        error={error}
        notice={authNotice}
        socialProviders={{
          google: socialProviders?.google.enabled ?? false,
          apple: socialProviders?.apple.enabled ?? false,
        }}
        onCreateAccount={() => {
          setAuthMode("register");
          setAuthNotice(null);
          setError(null);
        }}
        onLogin={async (input) => {
          setBusy(true);
          setError(null);
          setAuthNotice(null);
          try {
            const result = await api.login(input);
            if (result.mfaRequired) {
              setMfaTicket(result.mfaTicket);
              setAuthState("mfa");
            } else {
              await loadUser();
              await loadInitialData();
            }
          } catch (loginError) {
            setError(messageFor(loginError, t));
          } finally {
            setBusy(false);
          }
        }}
        onSocialLogin={async (provider, remember) => {
          setBusy(true);
          setError(null);
          setAuthNotice(null);
          try {
            let idToken: string | null = null;
            let name: string | undefined;
            if (provider === "google") {
              const response = await SocialLogin.login({
                provider: "google",
                options: {
                  scopes: ["email", "profile"],
                  // Do not restore a token issued for an older Google client
                  // configuration. Ask Google to mint one for the current app.
                  forcePrompt: true,
                },
              });
              if (response.result.responseType === "online") {
                idToken = response.result.idToken;
                name = response.result.profile.name ?? undefined;
              }
            } else {
              const response = await SocialLogin.login({
                provider: "apple",
                options: { scopes: ["email", "name"] },
              });
              idToken = response.result.idToken;
              name = [
                response.result.profile.givenName,
                response.result.profile.familyName,
              ]
                .filter(Boolean)
                .join(" ");
            }
            if (!idToken) throw new Error("SOCIAL_LOGIN_FAILED");
            const result = await api.socialLogin({
              provider,
              idToken,
              name,
              remember,
              deviceName: "iPhone",
            });
            if (result.mfaRequired) {
              setMfaTicket(result.mfaTicket);
              setAuthState("mfa");
            } else {
              await loadUser();
              await loadInitialData();
            }
          } catch (socialError) {
            if (
              typeof socialError === "object" &&
              socialError !== null &&
              "code" in socialError &&
              socialError.code === "USER_CANCELLED"
            ) {
              return;
            }
            setError(messageFor(socialError, t));
          } finally {
            setBusy(false);
          }
        }}
      />
    );
  }
  if (authState === "mfa" && mfaTicket) {
    return (
      <MfaScreen
        busy={busy}
        error={error}
        onBack={() => {
          setAuthState("signed-out");
          setMfaTicket(null);
          setError(null);
        }}
        onVerify={async (code) => {
          setBusy(true);
          setError(null);
          try {
            await api.verifyMfa(mfaTicket, code);
            setMfaTicket(null);
            await loadUser();
            await loadInitialData();
          } catch (mfaError) {
            setError(messageFor(mfaError, t));
          } finally {
            setBusy(false);
          }
        }}
      />
    );
  }

  const titles: Record<Tab, [string, string?]> = {
    overview: [
      t("Overview"),
      user?.name
        ? t("Hello, {name}", { name: user.name.split(" ")[0] })
        : t("Today's portfolio overview"),
    ],
    holdings: [t("Holdings"), t("{count} assets", { count: holdings.length })],
    sentiment: [t("Intelligence"), t("Market events affecting your holdings")],
    transactions: [t("Transactions"), t("Activity across all accounts")],
    accounts: [
      t("Accounts"),
      t("{count} investment accounts", { count: accounts.length }),
    ],
    settings: [t("Settings"), t("Preferences and security")],
  };
  const [title, subtitle] = titles[tab];
  const secondaryView = tab === "settings";
  const mainTab = tab === "settings" ? null : tab;
  const showInitialLoading =
    mainTab !== null && loadingTabs[mainTab] && !loadedTabs[mainTab];
  const showTabContent =
    tab === "settings" || (mainTab !== null && loadedTabs[mainTab]);
  const openMainTab = (destination: MainTab) => {
    setLastMainTab(destination);
    setTab(destination);
  };
  return (
    <div className={`app-shell ${secondaryView ? "secondary-view" : ""}`}>
      <main className="screen">
        <ScreenHeader
          title={title}
          subtitle={subtitle}
          onMenu={() => setMenuOpen(true)}
          onBack={secondaryView ? () => setTab(lastMainTab) : undefined}
        />
        {error ? (
          <div className="page-error">
            {error}
            <button onClick={() => void loadTab(tab, 1, transactionSort)}>
              {t("Retry")}
            </button>
          </div>
        ) : null}
        {showInitialLoading ? <PageLoading section={mainTab} /> : null}
        {showTabContent && tab === "overview" && portfolio ? (
          <Dashboard
            portfolio={portfolio}
            onViewHoldings={() => {
              openMainTab("holdings");
              void loadTab("holdings", 1, "date-desc", {
                background: Boolean(loadedTabs.holdings),
              });
            }}
          />
        ) : null}
        {showTabContent && tab === "holdings" ? (
          <HoldingsList holdings={holdings} />
        ) : null}
        {showTabContent && tab === "sentiment" ? (
          <Suspense
            fallback={
              <div className="section-loading">
                <div className="loading-dot" />
                <span>{t("Loading…")}</span>
              </div>
            }
          >
            <LazySentimentScreen snapshot={sentiment} />
          </Suspense>
        ) : null}
        {showTabContent && tab === "transactions" ? (
          <TransactionsList
            transactions={transactions}
            page={transactionPage}
            totalPages={transactionPages}
            sort={transactionSort}
            onSort={(sort) => {
              setTransactionSort(sort);
              void loadTab("transactions", 1, sort);
            }}
            onPage={(page) =>
              void loadTab("transactions", page, transactionSort)
            }
          />
        ) : null}
        {showTabContent && tab === "accounts" ? (
          <AccountsList
            accounts={accounts}
            binanceConnection={binanceConnection}
            okxConnection={okxConnection}
            coinbaseConnection={coinbaseConnection}
            schwabConnection={schwabConnection}
            firstradeConnection={firstradeConnection}
            busy={busy}
            onConnectBinance={async (credentials) => {
              setBusy(true);
              setError(null);
              try {
                const response = await api.connectBinance(credentials);
                setBinanceConnection(response.binanceConnection);
                const refreshed = await api.accounts();
                setAccounts(refreshed.accounts);
                return response.message;
              } catch (connectionError) {
                const message = messageFor(connectionError, t);
                setError(message);
                throw new Error(message);
              } finally {
                setBusy(false);
              }
            }}
            onConnectOkx={async (credentials) => {
              setBusy(true);
              setError(null);
              try {
                const response = await api.connectOkx(credentials);
                setOkxConnection(response.connection);
                const refreshed = await api.accounts();
                setAccounts(refreshed.accounts);
                return response.message;
              } catch (connectionError) {
                const message = messageFor(connectionError, t);
                setError(message);
                throw new Error(message);
              } finally {
                setBusy(false);
              }
            }}
            onConnectCoinbase={async (credentials) => {
              setBusy(true);
              setError(null);
              try {
                const response = await api.connectCoinbase(credentials);
                setCoinbaseConnection(response.connection);
                const refreshed = await api.accounts();
                setAccounts(refreshed.accounts);
                return response.message;
              } catch (connectionError) {
                const message = messageFor(connectionError, t);
                setError(message);
                throw new Error(message);
              } finally {
                setBusy(false);
              }
            }}
            onImportFirstrade={async (file, confirmationToken) => {
              setBusy(true);
              setError(null);
              try {
                const response = await api.importFirstrade(
                  file,
                  confirmationToken,
                );
                if (response.status === "success") {
                  await loadTab("accounts");
                }
                return response;
              } catch (importError) {
                const message = messageFor(importError, t);
                setError(message);
                throw new Error(message);
              } finally {
                setBusy(false);
              }
            }}
            onImportSchwab={async (files, confirmationToken) => {
              setBusy(true);
              setError(null);
              try {
                const response = await api.importSchwab(
                  files,
                  confirmationToken,
                );
                if (response.status === "success") {
                  await loadTab("accounts");
                }
                return response;
              } catch (importError) {
                const message = messageFor(importError, t);
                setError(message);
                throw new Error(message);
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : null}
        {tab === "settings" && user ? (
          <SettingsScreen
            user={user}
            busy={busy}
            onChangePassword={async (input) => {
              setBusy(true);
              try {
                const response = await api.updatePassword(input);
                setUser((current) =>
                  current ? { ...current, hasPassword: true } : current,
                );
                return response.message;
              } finally {
                setBusy(false);
              }
            }}
            onStartMfa={async () => {
              setBusy(true);
              try {
                return await api.startMfaEnrollment();
              } finally {
                setBusy(false);
              }
            }}
            onConfirmMfa={async (code) => {
              setBusy(true);
              try {
                const response = await api.confirmMfaEnrollment(code);
                setUser((current) =>
                  current ? { ...current, mfaEnabled: true } : current,
                );
                return response;
              } finally {
                setBusy(false);
              }
            }}
            onDisableMfa={async (code) => {
              setBusy(true);
              try {
                const response = await api.disableMfa(code);
                setUser((current) =>
                  current ? { ...current, mfaEnabled: false } : current,
                );
                return response.message;
              } finally {
                setBusy(false);
              }
            }}
            onSavePreferences={async (preferences) => {
              setBusy(true);
              setError(null);
              try {
                const response = await api.updatePreferences(preferences);
                setUser(response.user);
                setPortfolio(null);
                await loadTab("overview");
              } catch (preferenceError) {
                setError(messageFor(preferenceError, t));
                throw preferenceError;
              } finally {
                setBusy(false);
              }
            }}
            onLogout={() =>
              void (async () => {
                setBusy(true);
                await api.logout();
                setBusy(false);
                endSession();
              })()
            }
          />
        ) : null}
      </main>
      {!secondaryView ? (
        <nav className="ios-tab-bar" aria-label={t("Menu")}>
          <TabButton
            active={tab === "overview"}
            label={t("Overview")}
            onClick={() => {
              openMainTab("overview");
              void loadTab("overview", 1, "date-desc", {
                background: Boolean(loadedTabs.overview),
              });
            }}
            icon={<ChartNoAxesCombined />}
          />
          <TabButton
            active={tab === "holdings"}
            label={t("Holdings")}
            onClick={() => {
              openMainTab("holdings");
              void loadTab("holdings", 1, "date-desc", {
                background: Boolean(loadedTabs.holdings),
              });
            }}
            icon={<WalletCards />}
          />
          <TabButton
            active={tab === "sentiment"}
            label={t("Intelligence")}
            onClick={() => {
              openMainTab("sentiment");
              void loadTab("sentiment", 1, "date-desc", {
                background: Boolean(loadedTabs.sentiment),
              });
            }}
            icon={<Radar />}
          />
          <TabButton
            active={tab === "transactions"}
            label={t("Transactions")}
            onClick={() => {
              openMainTab("transactions");
              void loadTab("transactions", 1, transactionSort, {
                background: Boolean(loadedTabs.transactions),
              });
            }}
            icon={<ListRestart />}
          />
          <TabButton
            active={tab === "accounts"}
            label={t("Accounts")}
            onClick={() => {
              openMainTab("accounts");
              void loadTab("accounts", 1, "date-desc", {
                background: Boolean(loadedTabs.accounts),
              });
            }}
            icon={<Landmark />}
          />
        </nav>
      ) : null}
      {user ? (
        <SideMenu
          open={menuOpen}
          dragProgress={menuDragProgress}
          user={user}
          appearance={appearance}
          onAppearanceChange={setAppearance}
          onClose={() => setMenuOpen(false)}
          onNavigate={(destination) => {
            setMenuOpen(false);
            setTab(destination);
          }}
        />
      ) : null}
    </div>
  );
}

function TabButton({
  active,
  label,
  onClick,
  icon,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={active ? "active" : ""}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={label}
    >
      <span className="ios-tab-icon">{icon}</span>
      <span className="ios-tab-label">{label}</span>
    </button>
  );
}
