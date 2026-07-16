import "server-only";

import { withApiRequestLog } from "@/modules/api-logs/api-request-logger";
import { createCoinbaseJwt, type CoinbaseJwtCredentials } from "./coinbase-jwt";

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_PAGES = 100;

export type CoinbaseCredentials = CoinbaseJwtCredentials;

export interface CoinbaseMoney {
  amount: string;
  currency: string;
}

export interface CoinbaseAccount {
  id: string;
  name: string;
  primary: boolean;
  type: "wallet" | "fiat" | "vault" | string;
  currency: {
    code: string;
    name: string;
    type: "crypto" | "fiat" | string;
  };
  balance: CoinbaseMoney;
  created_at: string;
  updated_at: string;
}

export interface CoinbaseTransaction {
  id: string;
  type: string;
  status: string;
  amount: CoinbaseMoney;
  native_amount: CoinbaseMoney;
  description?: string | null;
  created_at: string;
  details?: { title?: string; subtitle?: string | null };
  network?: { transaction_fee?: CoinbaseMoney };
  advanced_trade_fill?: {
    fill_price: string;
    product_id: string;
    order_id: string;
    commission: string;
    order_side: "BUY" | "SELL" | string;
  };
}

export interface CoinbaseKeyPermissions {
  can_view: boolean;
  can_trade: boolean;
  can_transfer: boolean;
  can_receive: boolean;
  portfolio_uuid?: string;
  portfolio_type?: string;
}

interface CoinbasePagination {
  next_uri?: string | null;
}

interface CoinbaseEnvelope<T> {
  data: T;
  pagination?: CoinbasePagination;
  errors?: Array<{ id?: string; message?: string }>;
}

interface CoinbaseExchangeRates {
  currency: string;
  rates: Record<string, string>;
}

export class CoinbaseApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "CoinbaseApiError";
  }
}

function safeNextUri(value: string | null | undefined): string | null {
  if (!value) return null;
  const url = new URL(value, "https://api.coinbase.com");
  if (
    url.origin !== "https://api.coinbase.com" ||
    !url.pathname.startsWith("/")
  ) {
    throw new CoinbaseApiError("Coinbase returned an invalid pagination URL.");
  }
  return `${url.pathname}${url.search}`;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as
    (T & { errors?: Array<{ id?: string; message?: string }> }) | null;
  if (!response.ok || !payload) {
    const firstError = payload?.errors?.[0];
    throw new CoinbaseApiError(
      firstError?.message ||
        (response.status === 429
          ? "Coinbase rate limit reached. Please wait and try again."
          : "Coinbase rejected the request."),
      response.status,
      firstError?.id,
    );
  }
  return payload;
}

export class CoinbaseApiClient {
  private accountsPromise?: Promise<CoinbaseAccount[]>;

  constructor(
    private readonly credentials: CoinbaseCredentials,
    private readonly logUserId?: string,
  ) {}

  private async get<T>(requestPath: string, authenticated = true): Promise<T> {
    const url = new URL(requestPath, "https://api.coinbase.com");
    if (url.origin !== "https://api.coinbase.com") {
      throw new CoinbaseApiError("Coinbase request host is invalid.");
    }
    const jwtPath = url.pathname;
    return withApiRequestLog(
      { provider: "COINBASE", operation: jwtPath, userId: this.logUserId },
      async () => {
        const response = await fetch(url, {
          cache: "no-store",
          headers: authenticated
            ? {
                Authorization: `Bearer ${createCoinbaseJwt(
                  this.credentials,
                  "GET",
                  jwtPath,
                )}`,
              }
            : undefined,
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        return parseResponse<T>(response);
      },
    );
  }

  getKeyPermissions(): Promise<CoinbaseKeyPermissions> {
    return this.get("/api/v3/brokerage/key_permissions");
  }

  private async loadAccounts(): Promise<CoinbaseAccount[]> {
    const accounts: CoinbaseAccount[] = [];
    let nextUri: string | null = "/v2/accounts?limit=100";
    for (let page = 0; nextUri && page < MAX_PAGES; page += 1) {
      const response: CoinbaseEnvelope<CoinbaseAccount[]> =
        await this.get(nextUri);
      accounts.push(...response.data);
      nextUri = safeNextUri(response.pagination?.next_uri);
    }
    return accounts;
  }

  getAccounts(): Promise<CoinbaseAccount[]> {
    this.accountsPromise ??= this.loadAccounts();
    return this.accountsPromise;
  }

  async getTransactions(
    accountId: string,
    since?: Date,
  ): Promise<CoinbaseTransaction[]> {
    const transactions: CoinbaseTransaction[] = [];
    let nextUri: string | null =
      `/v2/accounts/${encodeURIComponent(accountId)}/transactions?limit=100`;
    for (let page = 0; nextUri && page < MAX_PAGES; page += 1) {
      const response: CoinbaseEnvelope<CoinbaseTransaction[]> =
        await this.get(nextUri);
      const current = since
        ? response.data.filter(
            (transaction) =>
              new Date(transaction.created_at).getTime() >= since.getTime(),
          )
        : response.data;
      transactions.push(...current);
      const oldest = response.data.at(-1);
      if (
        since &&
        oldest &&
        new Date(oldest.created_at).getTime() < since.getTime()
      ) {
        break;
      }
      nextUri = safeNextUri(response.pagination?.next_uri);
    }
    return transactions;
  }

  async getUsdExchangeRates(): Promise<Record<string, string>> {
    const response = await this.get<CoinbaseEnvelope<CoinbaseExchangeRates>>(
      "/v2/exchange-rates?currency=USD",
      false,
    );
    return response.data.rates;
  }
}
