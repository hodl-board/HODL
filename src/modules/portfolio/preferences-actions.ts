"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import type { PortfolioPreferenceActionState } from "@/modules/portfolio/portfolio-preference-action-state";

const baseCurrencySchema = z.enum(["USD", "HKD", "CNY", "USDT"]);

export async function updatePortfolioPreferencesAction(
  _previousState: PortfolioPreferenceActionState,
  formData: FormData,
): Promise<PortfolioPreferenceActionState> {
  try {
    const userId = await requireCurrentUserId();
    const baseCurrency = baseCurrencySchema.parse(formData.get("baseCurrency"));
    const hideSmallBalances = formData.get("hideSmallBalances") === "on";
    await getDb().user.update({
      where: { id: userId },
      data: { baseCurrency, hideSmallBalances },
    });
    revalidatePath("/", "layout");
    return { status: "success", message: "Portfolio preferences saved." };
  } catch {
    return {
      status: "error",
      message: "Display preference could not be saved.",
    };
  }
}
