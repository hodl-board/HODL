import "server-only";

import { withApiRequestLog } from "@/modules/api-logs/api-request-logger";
import { signOkxRequest } from "./okx-signature";

const REQUEST_TIMEOUT_MS = 15_000;

type QueryValue = string | number | boolean | undefined;

export interface OkxCredentials {
  apiKey: string;
  secretKey: string;
  passphrase: string;
}

export interface OkxAccountConfig {
  uid: string;
  mainUid: string;
  acctLv: string;
  label: string;
  ip: string;
  perm: string;
  type: string;
}

export interface OkxTradingBalanceDetail {
  ccy: string;
  cashBal: string;
  availBal: string;
  frozenBal: string;
  eq: string;
  eqUsd: string;
  uTime: string;
}

export interface OkxTradingBalance {
  totalEq: string;
  uTime: string;
  details: OkxTradingBalanceDetail[];
}

export interface OkxFundingBalance {
  ccy: string;
  bal: string;
  frozenBal: string;
  availBal: string;
}

export interface OkxTicker {
  instId: string;
  last: string;
  open24h: string;
  ts: string;
}

export interface OkxFill {
  instId: string;
  tradeId: string;
  ordId: string;
  billId: string;
  side: "buy" | "sell";
  fillPx: string;
  fillSz: string;
  fee: string;
  feeCcy: string;
  fillTime: string;
  ts: string;
}

export interface OkxDeposit {
  depId: string;
  txId: string;
  ccy: string;
  chain: string;
  amt: string;
  state: string;
  ts: string;
}

export interface OkxWithdrawal {
  wdId: string;
  txId: string;
  ccy: string;
  chain: string;
  amt: string;
  fee: string;
  state: string;
  ts: string;
}

interface OkxEnvelope<T> {
  code: string;
  msg: string;
  data: T;
}

export class OkxApiError extends Error {
  constructor(
    message: string,
    readonly code?: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "OkxApiError";
  }
}

function buildQuery(values: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return params.toString();
}

async function parseResponse<T>(response: Response): Promise<T> {
  const payload = (await response
    .json()
    .catch(() => null)) as OkxEnvelope<T> | null;
  if (!response.ok || !payload || payload.code !== "0") {
    const message =
      payload?.msg ||
      (response.status === 429
        ? "OKX rate limit reached. Please wait and try again."
        : "OKX rejected the request.");
    throw new OkxApiError(message, payload?.code, response.status);
  }
  return payload.data;
}

export class OkxApiClient {
  private timeOffsetMs: number | null = null;

  constructor(
    private readonly credentials: OkxCredentials,
    private readonly baseUrl = "https://www.okx.com",
    private readonly logUserId?: string,
  ) {}

  private async publicGet<T>(
    path: string,
    params: Record<string, QueryValue> = {},
  ): Promise<T> {
    return withApiRequestLog(
      { provider: "OKX", operation: path, userId: this.logUserId },
      async () => {
        const query = buildQuery(params);
        const requestPath = `${path}${query ? `?${query}` : ""}`;
        const response = await fetch(`${this.baseUrl}${requestPath}`, {
          cache: "no-store",
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        return parseResponse<T>(response);
      },
    );
  }

  private async timestamp(): Promise<string> {
    if (this.timeOffsetMs === null) {
      const startedAt = Date.now();
      const [result] = await this.publicGet<Array<{ ts: string }>>(
        "/api/v5/public/time",
      );
      if (!result) throw new OkxApiError("OKX returned no server time.");
      const roundTrip = Date.now() - startedAt;
      this.timeOffsetMs = Number(result.ts) + roundTrip / 2 - Date.now();
    }
    return new Date(Date.now() + this.timeOffsetMs).toISOString();
  }

  private async signedGet<T>(
    path: string,
    params: Record<string, QueryValue> = {},
  ): Promise<T> {
    return withApiRequestLog(
      { provider: "OKX", operation: path, userId: this.logUserId },
      async () => {
        const query = buildQuery(params);
        const requestPath = `${path}${query ? `?${query}` : ""}`;
        const timestamp = await this.timestamp();
        const response = await fetch(`${this.baseUrl}${requestPath}`, {
          cache: "no-store",
          headers: {
            "OK-ACCESS-KEY": this.credentials.apiKey,
            "OK-ACCESS-SIGN": signOkxRequest(
              timestamp,
              "GET",
              requestPath,
              "",
              this.credentials.secretKey,
            ),
            "OK-ACCESS-TIMESTAMP": timestamp,
            "OK-ACCESS-PASSPHRASE": this.credentials.passphrase,
          },
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        return parseResponse<T>(response);
      },
    );
  }

  async getAccountConfig(): Promise<OkxAccountConfig> {
    const [config] = await this.signedGet<OkxAccountConfig[]>(
      "/api/v5/account/config",
    );
    if (!config)
      throw new OkxApiError("OKX returned no account configuration.");
    return config;
  }

  getTradingBalances(): Promise<OkxTradingBalance[]> {
    return this.signedGet("/api/v5/account/balance");
  }

  getFundingBalances(): Promise<OkxFundingBalance[]> {
    return this.signedGet("/api/v5/asset/balances");
  }

  getSpotTickers(): Promise<OkxTicker[]> {
    return this.publicGet("/api/v5/market/tickers", { instType: "SPOT" });
  }

  getFills(
    params: {
      after?: string;
      begin?: number;
    } = {},
  ): Promise<OkxFill[]> {
    return this.signedGet("/api/v5/trade/fills-history", {
      instType: "SPOT",
      limit: 100,
      ...params,
    });
  }

  getDeposits(params: { after?: string } = {}): Promise<OkxDeposit[]> {
    return this.signedGet("/api/v5/asset/deposit-history", params);
  }

  getWithdrawals(params: { after?: string } = {}): Promise<OkxWithdrawal[]> {
    return this.signedGet("/api/v5/asset/withdrawal-history", params);
  }
}
