import { SecureSession } from "./secure-session";
import type {
  Account,
  ApiConnection,
  CsvImportResult,
  FirstradeConnection,
  Holding,
  MarketIntelligenceSnapshot,
  Portfolio,
  SchwabConnection,
  TokenPair,
  Transaction,
  User,
} from "./types";

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "");
const baseUrl = configuredBaseUrl || "http://localhost:3000";
let accessToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    readonly detail?: string,
  ) {
    super(detail ?? code);
  }
}

export type SocialProviderConfiguration = {
  google: {
    enabled: boolean;
    iosClientId: string | null;
    serverClientId: string | null;
  };
  apple: { enabled: boolean; clientId: string };
};

async function responseJson(response: Response) {
  return (await response.json().catch(() => ({}))) as Record<string, unknown>;
}

async function saveTokens(tokens: TokenPair) {
  accessToken = tokens.accessToken;
  await SecureSession.set({ value: tokens.refreshToken });
}

async function refreshAccess(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const { value: refreshToken } = await SecureSession.get();
    if (!refreshToken) return false;
    const response = await fetch(`${baseUrl}/api/mobile/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) {
      accessToken = null;
      await SecureSession.remove();
      return false;
    }
    const data = (await response.json()) as { tokens: TokenPair };
    await saveTokens(data.tokens);
    return true;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!accessToken && !(await refreshAccess())) {
    throw new ApiError("UNAUTHORIZED", 401);
  }
  const send = () =>
    fetch(`${baseUrl}/api/mobile/v1${path}`, {
      ...init,
      headers: {
        ...(init.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...init.headers,
        Authorization: `Bearer ${accessToken}`,
      },
    });
  let response = await send();
  if (response.status === 401 && (await refreshAccess()))
    response = await send();
  if (!response.ok) {
    const body = await responseJson(response);
    throw new ApiError(
      String(body.error ?? "REQUEST_FAILED"),
      response.status,
      typeof body.message === "string" ? body.message : undefined,
    );
  }
  return response.json() as Promise<T>;
}

export const api = {
  get baseUrl() {
    return baseUrl;
  },

  async restoreSession() {
    return refreshAccess();
  },

  async socialProviders() {
    const response = await fetch(`${baseUrl}/api/mobile/v1/auth/providers`);
    const data = await responseJson(response);
    if (!response.ok) {
      throw new ApiError(
        String(data.error ?? "REQUEST_FAILED"),
        response.status,
      );
    }
    return data as unknown as { providers: SocialProviderConfiguration };
  },

  async socialLogin(input: {
    provider: "google" | "apple";
    idToken: string;
    name?: string;
    remember: boolean;
    deviceName?: string;
  }) {
    const response = await fetch(`${baseUrl}/api/mobile/v1/auth/social`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, platform: "ios" }),
    });
    const data = await responseJson(response);
    if (!response.ok) {
      throw new ApiError(
        String(data.error ?? "SOCIAL_LOGIN_FAILED"),
        response.status,
      );
    }
    if (data.mfaRequired) {
      return { mfaRequired: true as const, mfaTicket: String(data.mfaTicket) };
    }
    await saveTokens(data.tokens as unknown as TokenPair);
    return { mfaRequired: false as const };
  },

  async login(input: {
    email: string;
    password: string;
    remember: boolean;
    deviceName?: string;
  }) {
    const response = await fetch(`${baseUrl}/api/mobile/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...input,
        email: normalizeEmail(input.email),
        platform: "ios",
      }),
    });
    const data = await responseJson(response);
    if (!response.ok) {
      throw new ApiError(String(data.error ?? "LOGIN_FAILED"), response.status);
    }
    if (data.mfaRequired) {
      return { mfaRequired: true as const, mfaTicket: String(data.mfaTicket) };
    }
    await saveTokens(data.tokens as unknown as TokenPair);
    return { mfaRequired: false as const };
  },

  async register(input: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) {
    const response = await fetch(`${baseUrl}/api/mobile/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...input,
        name: input.name.trim(),
        email: normalizeEmail(input.email),
        remember: true,
      }),
    });
    const data = await responseJson(response);
    if (!response.ok) {
      throw new ApiError(
        String(data.error ?? "REGISTRATION_FAILED"),
        response.status,
      );
    }
  },

  async verifyMfa(mfaTicket: string, code: string) {
    const response = await fetch(`${baseUrl}/api/mobile/v1/auth/mfa`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mfaTicket, code }),
    });
    const data = await responseJson(response);
    if (!response.ok) {
      throw new ApiError(String(data.error ?? "MFA_FAILED"), response.status);
    }
    await saveTokens(data.tokens as unknown as TokenPair);
  },

  async logout() {
    try {
      if (accessToken) await request("/auth/logout", { method: "POST" });
    } finally {
      accessToken = null;
      await SecureSession.remove();
    }
  },

  me: () => request<{ user: User }>("/me"),
  updatePreferences: (input: {
    baseCurrency: string;
    hideSmallBalances: boolean;
  }) =>
    request<{ user: User }>("/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  updatePassword: (input: {
    currentPassword?: string;
    password: string;
    confirmPassword: string;
  }) =>
    request<{ message: string; hasPassword: boolean }>("/security/password", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  startMfaEnrollment: () =>
    request<{
      message: string;
      qrCodeDataUrl: string;
      manualKey: string;
      setupUri: string;
    }>("/security/mfa", { method: "POST" }),
  confirmMfaEnrollment: (code: string) =>
    request<{ message: string; recoveryCodes: string[] }>("/security/mfa", {
      method: "PATCH",
      body: JSON.stringify({ code }),
    }),
  disableMfa: (code: string) =>
    request<{ message: string }>("/security/mfa", {
      method: "DELETE",
      body: JSON.stringify({ code }),
    }),
  portfolio: () => request<{ portfolio: Portfolio }>("/portfolio"),
  holdings: () =>
    request<{ holdings: Holding[]; baseCurrency: string }>("/holdings"),
  sentiment: () =>
    request<{ sentiment: MarketIntelligenceSnapshot }>("/sentiment"),
  accounts: () =>
    request<{
      accounts: Account[];
      baseCurrency: string;
      binanceConnection: ApiConnection | null;
      okxConnection: ApiConnection | null;
      coinbaseConnection: ApiConnection | null;
      schwabConnection: SchwabConnection | null;
      firstradeConnection: FirstradeConnection | null;
    }>("/accounts"),
  connectBinance: (input: { apiKey: string; secretKey: string }) =>
    request<{
      message: string;
      binanceConnection: ApiConnection;
    }>("/connections/binance", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  connectOkx: (input: {
    apiKey: string;
    secretKey: string;
    passphrase: string;
  }) =>
    request<{ message: string; connection: ApiConnection }>(
      "/connections/okx",
      { method: "POST", body: JSON.stringify(input) },
    ),
  connectCoinbase: (input: { keyName: string; privateKey: string }) =>
    request<{ message: string; connection: ApiConnection }>(
      "/connections/coinbase",
      { method: "POST", body: JSON.stringify(input) },
    ),
  importFirstrade: (file: File, confirmationToken?: string) => {
    const body = new FormData();
    body.set("csvFile", file);
    if (confirmationToken) body.set("confirmationToken", confirmationToken);
    return request<CsvImportResult>("/imports/firstrade", {
      method: "POST",
      body,
    });
  },
  importSchwab: (
    input: { positionsFile: File | null; transactionsFile: File | null },
    confirmationToken?: string,
  ) => {
    const body = new FormData();
    if (input.positionsFile) body.set("positionsCsvFile", input.positionsFile);
    if (input.transactionsFile)
      body.set("transactionsCsvFile", input.transactionsFile);
    if (confirmationToken) body.set("confirmationToken", confirmationToken);
    return request<CsvImportResult>("/imports/schwab", {
      method: "POST",
      body,
    });
  },
  transactions: (page = 1, sort = "date-desc") =>
    request<{
      transactions: Transaction[];
      page: number;
      total: number;
      totalPages: number;
    }>(`/transactions?page=${page}&sort=${encodeURIComponent(sort)}`),
};
