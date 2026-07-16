"use server";

import { revalidatePath } from "next/cache";
import type { FirstradeImportState } from "@/modules/imports/firstrade-import-state";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import {
  importFirstradeCsvFile,
  previewFirstradeCsvFile,
} from "@/modules/imports/services/firstrade-import";
import { syncGlobalStockPrices } from "@/modules/market-prices/services/global-stock-price-sync";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function isUploadedFile(value: FormDataEntryValue | null): value is File {
  return (
    value !== null &&
    typeof value === "object" &&
    "name" in value &&
    "size" in value &&
    "text" in value
  );
}

export async function importFirstradeCsv(
  previousState: FirstradeImportState,
  formData: FormData,
): Promise<FirstradeImportState> {
  const file = formData.get("csvFile");
  if (!isUploadedFile(file) || file.size === 0) {
    return { status: "error", message: "Choose a Firstrade CSV file first." };
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return { status: "error", message: "Firstrade exports must be CSV files." };
  }
  if (file.size > MAX_FILE_SIZE) {
    return {
      status: "error",
      message: "The CSV file must be smaller than 5 MB.",
    };
  }

  try {
    const userId = await requireCurrentUserId();
    const csv = await file.text();
    const preview = await previewFirstradeCsvFile(
      userId,
      file.name.slice(0, 255),
      csv,
    );
    if (
      previousState.status !== "preview" ||
      previousState.confirmationToken !== preview.contentHash
    ) {
      return {
        status: "preview",
        message: "Review these changes. Nothing has been imported yet.",
        confirmationToken: preview.contentHash,
        previewLines: [
          `${preview.accountName} account history`,
          ...preview.summary,
        ],
      };
    }
    const result = await importFirstradeCsvFile(
      userId,
      file.name.slice(0, 255),
      csv,
    );
    const priceSync = await syncGlobalStockPrices().catch(() => null);
    await captureCurrentPortfolioSnapshots(userId);
    revalidatePath("/", "layout");

    if (result.duplicate) {
      return {
        status: "success",
        message:
          "This file was already imported. No duplicate transactions were added.",
      };
    }
    const warning =
      result.invalidRows > 0
        ? ` ${result.invalidRows} invalid row${result.invalidRows === 1 ? " was" : "s were"} skipped.`
        : "";
    const priceMessage =
      priceSync?.status === "completed" && priceSync.updatedSymbols > 0
        ? ` Live prices updated for ${priceSync.updatedSymbols} symbol${priceSync.updatedSymbols === 1 ? "" : "s"}.`
        : "";
    return {
      status: "success",
      message: `${result.accountName} updated: ${result.transactions} transactions imported and ${result.holdings} open positions reconstructed.${priceMessage}${warning}`,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message.slice(0, 400)
        : "The Firstrade CSV could not be imported.";
    return { status: "error", message };
  }
}
