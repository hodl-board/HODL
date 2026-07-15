import "server-only";

import { withApiRequestLog } from "@/modules/api-logs/api-request-logger";
import { signBinanceQuery } from "./binance-signature";

const REQUEST_TIMEOUT_MS = 15_000;
const RECV_WINDOW_MS = 5_000;

type QueryValue = string | number | boolean | undefined;

export interface BinanceCredentials {
  apiKey: string;
  secretKey: string;
}

export interface BinanceBalance {
  asset: string;
  free: string;
  locked: string;
}

export interface BinanceAccount {
  accountType: string;
  canDeposit: boolean;
  canTrade: boolean;
  canWithdraw: boolean;
  permissions?: string[];
  updateTime: number;
  balances: BinanceBalance[];
}

export interface BinanceApiRestrictions {
  enableReading: boolean;
  enableSpotAndMarginTrading: boolean;
  enableWithdrawals: boolean;
  ipRestrict: boolean;
}

export interface BinanceSymbolInfo {
  symbol: string;
  status: string;
  baseAsset: string;
  quoteAsset: string;
  isSpotTradingAllowed?: boolean;
}

export interface BinanceTrade {
  symbol: string;
  id: number;
  orderId: number;
  price: string;
  qty: string;
  quoteQty: string;
  commission: string;
  commissionAsset: string;
  time: number;
  isBuyer: boolean;
  isMaker: boolean;
}

export interface BinanceDeposit {
  id: string;
  amount: string;
  coin: string;
  network?: string;
  status: number;
  address?: string;
  txId?: string;
  insertTime: number;
  completeTime?: string;
}

export interface BinanceWithdrawal {
  id: string;
  amount: string;
  transactionFee: string;
  coin: string;
  network?: string;
  status: number;
  txId?: string;
  applyTime: string;
  completeTime?: string;
}

export interface BinanceTicker {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
}

interface BinanceErrorPayload {
  code?: number;
  msg?: string;
}

export class BinanceApiError extends Error {
  constructor(
    message: string,
    readonly code?: number,
    readonly status?: number,
  ) {
    super(message);
    this.name = "BinanceApiError";
  }
}

function buildQuery(values: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) params.set(key, String(value));
  }
  return params.toString();
}

async function parseResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as
    T | BinanceErrorPayload | null;

  if (!response.ok) {
    const error = payload as BinanceErrorPayload | null;
    const message =
      error?.msg ||
      (response.status === 429
        ? "Binance rate limit reached. Please wait and try again."
        : "Binance rejected the request.");
    throw new BinanceApiError(message, error?.code, response.status);
  }

  return payload as T;
}

export class BinanceApiClient {
  private timeOffsetMs: number | null = null;

  constructor(
    private readonly credentials: BinanceCredentials,
    private readonly baseUrl = "https://api.binance.com",
    private readonly logUserId?: string,
  ) {}

  private async publicGet<T>(
    path: string,
    params: Record<string, QueryValue> = {},
  ): Promise<T> {
    return withApiRequestLog(
      {
        provider: "BINANCE",
        operation: path,
        userId: this.logUserId,
      },
      async () => {
        const query = buildQuery(params);
        const response = await fetch(
          `${this.baseUrl}${path}${query ? `?${query}` : ""}`,
          {
            cache: "no-store",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          },
        );
        return parseResponse<T>(response);
      },
    );
  }

  private async timestamp(): Promise<number> {
    if (this.timeOffsetMs === null) {
      const startedAt = Date.now();
      const result = await this.publicGet<{ serverTime: number }>(
        "/api/v3/time",
      );
      const roundTrip = Date.now() - startedAt;
      this.timeOffsetMs = result.serverTime + roundTrip / 2 - Date.now();
    }
    return Math.floor(Date.now() + this.timeOffsetMs);
  }

  private async signedGet<T>(
    path: string,
    params: Record<string, QueryValue> = {},
  ): Promise<T> {
    return withApiRequestLog(
      {
        provider: "BINANCE",
        operation: path,
        userId: this.logUserId,
      },
      async () => {
        const query = buildQuery({
          ...params,
          recvWindow: RECV_WINDOW_MS,
          timestamp: await this.timestamp(),
        });
        const signature = signBinanceQuery(query, this.credentials.secretKey);
        const response = await fetch(
          `${this.baseUrl}${path}?${query}&signature=${signature}`,
          {
            cache: "no-store",
            headers: { "X-MBX-APIKEY": this.credentials.apiKey },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          },
        );
        return parseResponse<T>(response);
      },
    );
  }

  getAccount(): Promise<BinanceAccount> {
    return this.signedGet("/api/v3/account", { omitZeroBalances: false });
  }

  getApiRestrictions(): Promise<BinanceApiRestrictions> {
    return this.signedGet("/sapi/v1/account/apiRestrictions");
  }

  async getExchangeSymbols(): Promise<BinanceSymbolInfo[]> {
    const response = await this.publicGet<{ symbols: BinanceSymbolInfo[] }>(
      "/api/v3/exchangeInfo",
      { permissions: "SPOT", showPermissionSets: false },
    );
    return response.symbols;
  }

  getAllTickers(): Promise<BinanceTicker[]> {
    return this.publicGet("/api/v3/ticker/24hr", {
      type: "MINI",
      symbolStatus: "TRADING",
    });
  }

  getTrades(symbol: string, fromId = 0): Promise<BinanceTrade[]> {
    return this.signedGet("/api/v3/myTrades", {
      symbol,
      fromId,
      limit: 1000,
    });
  }

  getDeposits(params: {
    startTime: number;
    endTime: number;
    offset: number;
  }): Promise<BinanceDeposit[]> {
    return this.signedGet("/sapi/v1/capital/deposit/hisrec", {
      ...params,
      limit: 1000,
      includeSource: false,
    });
  }

  getWithdrawals(params: {
    startTime: number;
    endTime: number;
    offset: number;
  }): Promise<BinanceWithdrawal[]> {
    return this.signedGet("/sapi/v1/capital/withdraw/history", {
      ...params,
      limit: 1000,
    });
  }
}
