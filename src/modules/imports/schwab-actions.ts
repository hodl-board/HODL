"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import type { SchwabImportState } from "@/modules/imports/schwab-import-state";
import { importSchwabPositionsCsvFile } from "@/modules/imports/services/schwab-positions-import";
import { importSchwabTransactionsCsvFile } from "@/modules/imports/services/schwab-transactions-import";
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

function validateFile(file: File, label: string): string | null {
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return `${label} must be a CSV file.`;
  }
  if (file.size > MAX_FILE_SIZE) {
    return `${label} must be smaller than 5 MB.`;
  }
  return null;
}

export async function importSchwabCsv(
  _previousState: SchwabImportState,
  formData: FormData,
): Promise<SchwabImportState> {
  const positionsValue = formData.get("positionsCsvFile");
  const transactionsValue = formData.get("transactionsCsvFile");
  const positionsFile =
    isUploadedFile(positionsValue) && positionsValue.size > 0
      ? positionsValue
      : null;
  const transactionsFile =
    isUploadedFile(transactionsValue) && transactionsValue.size > 0
      ? transactionsValue
      : null;
  if (!positionsFile && !transactionsFile) {
    return {
      status: "error",
      message: "Choose a Schwab positions or transactions CSV first.",
    };
  }
  if (positionsFile) {
    const error = validateFile(positionsFile, "The positions export");
    if (error) return { status: "error", message: error };
  }
  if (transactionsFile) {
    const error = validateFile(transactionsFile, "The transactions export");
    if (error) return { status: "error", message: error };
  }

  const completed: string[] = [];
  try {
    const userId = await requireCurrentUserId();
    if (positionsFile) {
      const result = await importSchwabPositionsCsvFile(
        userId,
        positionsFile.name.slice(0, 255),
        await positionsFile.text(),
      );
      const priceSync = result.duplicate
        ? null
        : await syncGlobalStockPrices().catch(() => null);
      const priceMessage =
        priceSync?.status === "completed" && priceSync.updatedSymbols > 0
          ? ` Live prices updated for ${priceSync.updatedSymbols} symbol${priceSync.updatedSymbols === 1 ? "" : "s"}.`
          : "";
      const warning =
        result.invalidRows > 0
          ? ` ${result.invalidRows} invalid position row${result.invalidRows === 1 ? " was" : "s were"} skipped.`
          : "";
      completed.push(
        result.duplicate
          ? "The positions snapshot was already imported; nothing was duplicated."
          : `${result.accountName} updated with ${result.positions} positions.${priceMessage}${warning}`,
      );
    }
    if (transactionsFile) {
      const result = await importSchwabTransactionsCsvFile(
        userId,
        transactionsFile.name.slice(0, 255),
        await transactionsFile.text(),
      );
      const warning =
        result.invalidRows > 0
          ? ` ${result.invalidRows} invalid transaction row${result.invalidRows === 1 ? " was" : "s were"} skipped.`
          : "";
      completed.push(
        result.duplicate
          ? "The transactions file was already imported; nothing was duplicated."
          : `${result.accountName} updated with ${result.transactions} transactions.${warning}`,
      );
    }
    await captureCurrentPortfolioSnapshots(userId);
    revalidatePath("/", "layout");
    return {
      status: "success",
      message: completed.join(" "),
    };
  } catch (error) {
    revalidatePath("/", "layout");
    const message =
      error instanceof Error
        ? error.message.slice(0, 400)
        : "The Schwab CSV could not be imported.";
    return {
      status: "error",
      message:
        completed.length > 0
          ? `${completed.join(" ")} The remaining file failed: ${message}`
          : message,
    };
  }
}
