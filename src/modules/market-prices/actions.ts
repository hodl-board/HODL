"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { syncGlobalStockPrices } from "@/modules/market-prices/services/global-stock-price-sync";

export async function syncGlobalMarketPrices(): Promise<void> {
  await requireCurrentUserId();
  await syncGlobalStockPrices();
  revalidatePath("/", "layout");
}
