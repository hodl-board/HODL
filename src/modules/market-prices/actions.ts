"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { syncGlobalStockPrices } from "@/modules/market-prices/services/global-stock-price-sync";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

export async function syncGlobalMarketPrices(): Promise<void> {
  const userId = await requireCurrentUserId();
  await syncGlobalStockPrices();
  await captureCurrentPortfolioSnapshots(userId);
  revalidatePath("/", "layout");
}
