"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import type { PortfolioPreferenceActionState } from "@/modules/portfolio/portfolio-preference-action-state";

export async function updatePortfolioPreferencesAction(
  _previousState: PortfolioPreferenceActionState,
  formData: FormData,
): Promise<PortfolioPreferenceActionState> {
  try {
    const userId = await requireCurrentUserId();
    const hideSmallBalances = formData.get("hideSmallBalances") === "on";
    await getDb().user.update({
      where: { id: userId },
      data: { hideSmallBalances },
    });
    revalidatePath("/", "layout");
    return { status: "success", message: "Display preference saved." };
  } catch {
    return {
      status: "error",
      message: "Display preference could not be saved.",
    };
  }
}
