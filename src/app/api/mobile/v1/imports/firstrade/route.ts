import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import {
  importFirstradeCsvFile,
  previewFirstradeCsvFile,
} from "@/modules/imports/services/firstrade-import";
import { syncGlobalStockPrices } from "@/modules/market-prices/services/global-stock-price-sync";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function uploadedFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File && value.size > 0;
}

export function OPTIONS(request: Request) {
  return mobileOptions(request);
}

export async function POST(request: Request) {
  if (invalidMobileOrigin(request)) {
    return mobileJson(
      request,
      { error: "ORIGIN_NOT_ALLOWED" },
      { status: 403 },
    );
  }
  const identity = await requireMobileIdentity(request);
  if (!identity)
    return mobileJson(request, { error: "UNAUTHORIZED" }, { status: 401 });

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("csvFile") ?? null;
  if (!uploadedFile(file)) {
    return mobileJson(
      request,
      { error: "INVALID_FILE", message: "Choose a Firstrade CSV file first." },
      { status: 400 },
    );
  }
  if (!file.name.toLowerCase().endsWith(".csv") || file.size > MAX_FILE_SIZE) {
    return mobileJson(
      request,
      {
        error: "INVALID_FILE",
        message: "Choose an original Firstrade CSV file smaller than 5 MB.",
      },
      { status: 400 },
    );
  }

  try {
    const fileName = file.name.slice(0, 255);
    const csv = await file.text();
    const preview = await previewFirstradeCsvFile(
      identity.userId,
      fileName,
      csv,
    );
    const confirmationToken = String(formData?.get("confirmationToken") ?? "");
    if (confirmationToken !== preview.contentHash) {
      return mobileJson(request, {
        status: "preview",
        message: "Review these changes. Nothing has been imported yet.",
        confirmationToken: preview.contentHash,
        previewLines: [
          `${preview.accountName} account history`,
          ...preview.summary,
        ],
      });
    }

    const result = await importFirstradeCsvFile(identity.userId, fileName, csv);
    const priceSync = await syncGlobalStockPrices().catch(() => null);
    await captureCurrentPortfolioSnapshots(identity.userId);
    const warning = result.invalidRows
      ? ` ${result.invalidRows} invalid rows were skipped.`
      : "";
    const priceMessage =
      priceSync?.status === "completed" && priceSync.updatedSymbols > 0
        ? ` Live prices updated for ${priceSync.updatedSymbols} symbols.`
        : "";
    return mobileJson(request, {
      status: "success",
      message: result.duplicate
        ? "This file was already imported. No duplicate transactions were added."
        : `${result.accountName} updated: ${result.transactions} transactions imported and ${result.holdings} open positions reconstructed.${priceMessage}${warning}`,
    });
  } catch (error) {
    return mobileJson(
      request,
      {
        error: "FIRSTRADE_IMPORT_FAILED",
        message:
          error instanceof Error
            ? error.message.slice(0, 400)
            : "The Firstrade CSV could not be imported.",
      },
      { status: 422 },
    );
  }
}
