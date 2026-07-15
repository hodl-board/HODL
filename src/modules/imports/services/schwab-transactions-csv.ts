import { createHash } from "node:crypto";
import Papa from "papaparse";
import type { TransactionType } from "@prisma/client";
import { schwabCsvAccountReference } from "@/modules/imports/services/schwab-positions-csv";

const requiredHeaders = [
  "Date",
  "Action",
  "Symbol",
  "Description",
  "Quantity",
  "Price",
  "Fees & Comm",
  "Amount",
] as const;

export interface SchwabTransactionRow {
  externalId: string;
  sourceHash: string;
  symbol?: string;
  assetName?: string;
  type: TransactionType;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  fee: number;
  occurredAt: Date;
  description: string;
}

export interface SchwabTransactionsCsvResult {
  transactions: SchwabTransactionRow[];
  invalidRows: Array<{ row: number; message: string }>;
  contentHash: string;
  rowCount: number;
  headers: string[];
  account: ReturnType<typeof schwabCsvAccountReference>;
}

function cleanText(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function numeric(value: unknown): number | null {
  const text = cleanText(value);
  if (!text || text === "--" || text === "N/A") return 0;
  const negative = /^\(.*\)$/.test(text);
  const parsed = Number(text.replaceAll(",", "").replace(/[$%()]/g, ""));
  if (!Number.isFinite(parsed)) return null;
  return negative ? -parsed : parsed;
}

function parseDate(value: unknown): Date | null {
  const text = cleanText(value);
  const match = text.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+as of\s+\d{1,2}\/\d{1,2}\/\d{4})?$/i,
  );
  if (!match) return null;
  const [, month, day, year] = match;
  const date = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day), 12),
  );
  return Number.isNaN(date.getTime()) ? null : date;
}

function transactionType(action: string, amount: number): TransactionType {
  const normalized = action.toUpperCase();
  if (/^BUY$|REINVEST SHARES|STOCK PURCHASE/.test(normalized)) return "BUY";
  if (/^SELL$|STOCK SALE/.test(normalized)) return "SELL";
  if (/DIVIDEND|CAPITAL GAIN DISTRIBUTION/.test(normalized)) return "DIVIDEND";
  if (/INTEREST/.test(normalized)) return "INTEREST";
  if (/FEE|TAX|WITHHOLD/.test(normalized)) return "FEE";
  if (/WIRE RECEIVED|DEPOSIT|MONEYLINK TRANSFER|JOURNAL/.test(normalized)) {
    return amount < 0 ? "WITHDRAWAL" : "DEPOSIT";
  }
  if (/WITHDRAWAL|WIRE SENT|DISBURSEMENT/.test(normalized)) return "WITHDRAWAL";
  return "TRANSFER";
}

function accountReference(fileName: string) {
  const match = fileName.match(/^(.+?)_X+([0-9]+)_Transactions_/i);
  if (!match?.[1] || !match[2]) {
    throw new Error(
      "The Schwab transaction filename must include the account type and masked account ending.",
    );
  }
  return schwabCsvAccountReference(match[1].replaceAll("_", " "), match[2]);
}

export function parseSchwabTransactionsCsv(
  fileName: string,
  csv: string,
): SchwabTransactionsCsvResult {
  const normalizedCsv = csv.replace(/^\uFEFF/, "");
  const parsed = Papa.parse<Record<string, string>>(normalizedCsv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (header) => header.trim(),
  });
  const headers = parsed.meta.fields ?? [];
  const missingHeaders = requiredHeaders.filter(
    (header) => !headers.includes(header),
  );
  if (missingHeaders.length > 0) {
    throw new Error(
      `This is not a supported Schwab transactions CSV. Missing columns: ${missingHeaders.join(", ")}.`,
    );
  }
  if (parsed.errors.some((error) => error.type === "Quotes")) {
    throw new Error(
      "The Schwab transactions CSV contains malformed quoted values.",
    );
  }

  const transactions: SchwabTransactionRow[] = [];
  const invalidRows: SchwabTransactionsCsvResult["invalidRows"] = [];
  const duplicateOccurrences = new Map<string, number>();

  parsed.data.forEach((row, index) => {
    const action = cleanText(row.Action);
    const description = cleanText(row.Description);
    const quantity = numeric(row.Quantity);
    const price = numeric(row.Price);
    const fee = numeric(row["Fees & Comm"]);
    const amount = numeric(row.Amount);
    const occurredAt = parseDate(row.Date);
    if (
      !action ||
      quantity === null ||
      price === null ||
      fee === null ||
      amount === null ||
      !occurredAt
    ) {
      invalidRows.push({
        row: index + 2,
        message: "Invalid date, action, quantity, price, fee, or amount.",
      });
      return;
    }

    const symbol = cleanText(row.Symbol).toUpperCase() || undefined;
    const type = transactionType(action, amount);
    if (
      (type === "BUY" || type === "SELL") &&
      (!symbol || quantity === 0 || price === 0)
    ) {
      invalidRows.push({
        row: index + 2,
        message: "A trade must include a symbol, quantity, and price.",
      });
      return;
    }

    const identity = requiredHeaders
      .map((header) => cleanText(row[header]))
      .join("|");
    const occurrence = (duplicateOccurrences.get(identity) ?? 0) + 1;
    duplicateOccurrences.set(identity, occurrence);
    const sourceHash = createHash("sha256")
      .update(`${identity}|${occurrence}`)
      .digest("hex");
    transactions.push({
      externalId: `schwab:csv:${sourceHash}`,
      sourceHash,
      symbol,
      assetName: symbol ? description || symbol : undefined,
      type,
      quantity: quantity === 0 ? undefined : Math.abs(quantity),
      unitPrice: price === 0 ? undefined : Math.abs(price),
      amount: type === "TRANSFER" ? amount : Math.abs(amount),
      fee: Math.abs(fee),
      occurredAt,
      description: description ? `${action} · ${description}` : action,
    });
  });

  return {
    transactions,
    invalidRows,
    contentHash: createHash("sha256").update(normalizedCsv).digest("hex"),
    rowCount: parsed.data.length,
    headers,
    account: accountReference(fileName),
  };
}
