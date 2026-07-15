import { withApiRequestLog } from "@/modules/api-logs/api-request-logger";

interface FrankfurterLatestResponse {
  base?: string;
  date?: string;
  rates?: Record<string, number>;
}

export interface UsdReferenceRates {
  asOf: string;
  CNY: number;
  HKD: number;
}

export class FrankfurterApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "FrankfurterApiError";
  }
}

export class FrankfurterCurrencyRateProvider {
  constructor(
    private readonly baseUrl = "https://api.frankfurter.dev/v1",
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async getLatestUsdRates(): Promise<UsdReferenceRates> {
    return withApiRequestLog(
      {
        provider: "FRANKFURTER",
        operation: "/latest",
        metadata: { base: "USD", symbols: ["CNY", "HKD"] },
      },
      async () => {
        const url = new URL(`${this.baseUrl.replace(/\/$/, "")}/latest`);
        url.searchParams.set("base", "USD");
        url.searchParams.set("symbols", "CNY,HKD");
        const response = await this.fetcher(url, {
          signal: AbortSignal.timeout(8_000),
          next: { revalidate: 60 * 60 },
        });
        if (!response.ok) {
          throw new FrankfurterApiError(
            `Frankfurter rate request failed with HTTP ${response.status}.`,
            response.status,
          );
        }

        const data = (await response.json()) as FrankfurterLatestResponse;
        const CNY = Number(data.rates?.CNY);
        const HKD = Number(data.rates?.HKD);
        if (
          data.base !== "USD" ||
          typeof data.date !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
          !Number.isFinite(CNY) ||
          CNY <= 0 ||
          !Number.isFinite(HKD) ||
          HKD <= 0
        ) {
          throw new FrankfurterApiError(
            "Frankfurter returned invalid reference rates.",
          );
        }
        return { asOf: data.date, CNY, HKD };
      },
    );
  }
}
