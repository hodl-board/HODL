import {
  invalidMobileOrigin,
  mobileJson,
  mobileOptions,
  requireMobileIdentity,
} from "@/modules/mobile-api/http";
import {
  importSchwabPositionsCsvFile,
  previewSchwabPositionsCsvFile,
} from "@/modules/imports/services/schwab-positions-import";
import { parseSchwabTransactionsCsv } from "@/modules/imports/services/schwab-transactions-csv";
import { importSchwabTransactionsCsvFile } from "@/modules/imports/services/schwab-transactions-import";
import { syncGlobalStockPrices } from "@/modules/market-prices/services/global-stock-price-sync";
import { captureCurrentPortfolioSnapshots } from "@/modules/portfolio/services/capture-current-portfolio-snapshots";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function optionalFile(value: FormDataEntryValue | null) {
  return value instanceof File && value.size > 0 ? value : null;
}

function fileError(file: File, label: string) {
  if (!file.name.toLowerCase().endsWith(".csv"))
    return `${label} must be a CSV file.`;
  if (file.size > MAX_FILE_SIZE) return `${label} must be smaller than 5 MB.`;
  return null;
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
  const positionsFile = optionalFile(formData?.get("positionsCsvFile") ?? null);
  const transactionsFile = optionalFile(
    formData?.get("transactionsCsvFile") ?? null,
  );
  if (!positionsFile && !transactionsFile) {
    return mobileJson(
      request,
      {
        error: "INVALID_FILE",
        message: "Choose a Schwab positions or transactions CSV first.",
      },
      { status: 400 },
    );
  }
  for (const [file, label] of [
    [positionsFile, "The positions export"],
    [transactionsFile, "The transactions export"],
  ] as const) {
    if (file) {
      const message = fileError(file, label);
      if (message)
        return mobileJson(
          request,
          { error: "INVALID_FILE", message },
          { status: 400 },
        );
    }
  }

  try {
    const positionsCsv = positionsFile ? await positionsFile.text() : null;
    const transactionsCsv = transactionsFile
      ? await transactionsFile.text()
      : null;
    const confirmationParts: string[] = [];
    const previewLines: string[] = [];
    let positionsAccountId: string | null = null;
    if (positionsFile && positionsCsv) {
      const preview = await previewSchwabPositionsCsvFile(
        identity.userId,
        positionsCsv,
      );
      positionsAccountId = preview.accountExternalId;
      confirmationParts.push(`positions:${preview.contentHash}`);
      previewLines.push(
        `${preview.accountName} positions as of ${new Date(preview.asOf).toLocaleString()}`,
        ...preview.summary,
      );
    }
    if (transactionsFile && transactionsCsv) {
      const parsed = parseSchwabTransactionsCsv(
        transactionsFile.name,
        transactionsCsv,
      );
      if (parsed.invalidRows.length) {
        throw new Error(
          `Import blocked: ${parsed.invalidRows.length} invalid Schwab transaction rows.`,
        );
      }
      if (
        positionsAccountId &&
        positionsAccountId !== parsed.account.externalId
      ) {
        throw new Error(
          "Import blocked: the positions and transactions files belong to different Schwab accounts.",
        );
      }
      confirmationParts.push(`transactions:${parsed.contentHash}`);
      previewLines.push(
        `${parsed.account.displayName}: ${parsed.transactions.length} transaction rows ready to merge`,
      );
    }
    const confirmationToken = confirmationParts.join("|");
    if (
      String(formData?.get("confirmationToken") ?? "") !== confirmationToken
    ) {
      return mobileJson(request, {
        status: "preview",
        message: "Review these changes. Nothing has been imported yet.",
        confirmationToken,
        previewLines,
      });
    }

    const completed: string[] = [];
    if (positionsFile && positionsCsv) {
      const result = await importSchwabPositionsCsvFile(
        identity.userId,
        positionsFile.name.slice(0, 255),
        positionsCsv,
      );
      if (!result.duplicate) await syncGlobalStockPrices().catch(() => null);
      completed.push(
        result.duplicate
          ? "The positions snapshot was already imported; nothing was duplicated."
          : `${result.accountName} updated with ${result.positions} positions.`,
      );
    }
    if (transactionsFile && transactionsCsv) {
      const result = await importSchwabTransactionsCsvFile(
        identity.userId,
        transactionsFile.name.slice(0, 255),
        transactionsCsv,
      );
      completed.push(
        result.duplicate
          ? "The transactions file was already imported; nothing was duplicated."
          : `${result.accountName} updated with ${result.transactions} transactions.`,
      );
    }
    await captureCurrentPortfolioSnapshots(identity.userId);
    return mobileJson(request, {
      status: "success",
      message: completed.join(" "),
    });
  } catch (error) {
    return mobileJson(
      request,
      {
        error: "SCHWAB_IMPORT_FAILED",
        message:
          error instanceof Error
            ? error.message.slice(0, 400)
            : "The Schwab CSV could not be imported.",
      },
      { status: 422 },
    );
  }
}
