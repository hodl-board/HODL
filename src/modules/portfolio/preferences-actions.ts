"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import type { PortfolioPreferenceActionState } from "@/modules/portfolio/portfolio-preference-action-state";
import { parsePortfolioPreferenceFormData } from "@/modules/portfolio/services/portfolio-preference-input";

export async function updatePortfolioPreferencesAction(
  _previousState: PortfolioPreferenceActionState,
  formData: FormData,
): Promise<PortfolioPreferenceActionState> {
  try {
    const userId = await requireCurrentUserId();
    const { baseCurrency, hideSmallBalances } =
      parsePortfolioPreferenceFormData(formData);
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
