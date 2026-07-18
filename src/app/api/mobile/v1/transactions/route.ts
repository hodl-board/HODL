import { z } from "zod";
import {
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import { getTransactionPageForUser } from "@/modules/portfolio/data/portfolio-dal";

const querySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  search: z.string().trim().max(100).default(""),
  broker: z
    .enum(["all", "Binance", "OKX", "Coinbase", "Schwab", "Firstrade"])
    .default("all"),
  type: z
    .enum([
      "all",
      "Buy",
      "Sell",
      "Deposit",
      "Withdrawal",
      "Staking reward",
      "Dividend",
      "Other",
    ])
    .default("all"),
  sort: z
    .enum(["date-desc", "date-asc", "amount-desc", "amount-asc"])
    .default("date-desc"),
});

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function GET(request: Request) {
  const identity = await requireMobileIdentity(request);
  if (!identity) {
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });
  }
  const url = new URL(request.url);
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    return mobileJson(request, { error: "INVALID_QUERY" }, { status: 400 });
  }
  const result = await getTransactionPageForUser(identity.userId, parsed.data);
  return mobileJson(request, result, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
