import { createHash } from "node:crypto";
import Papa from "papaparse";
import type { NormalizedTransaction } from "@/modules/broker-connections/adapters/broker-adapter";

const requiredHeaders = [
  "Symbol",
  "Quantity",
  "Price",
  "Action",
  "Description",
  "TradeDate",
  "SettledDate",
  "Interest",
  "Amount",
  "Commission",
  "Fee",
  "CUSIP",
  "RecordType",
] as const;

type FirstradeTransactionType = NormalizedTransaction["type"];

export interface ParsedFirstradeTransaction {
  externalId: string;
  symbol?: string;
  type: FirstradeTransactionType;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  fee: number;
  occurredAt: Date;
  description: string;
  assetName?: string;
}

export interface FirstradeCsvResult {
  transactions: ParsedFirstradeTransaction[];
  invalidRows: Array<{ row: number; message: string }>;
  contentHash: string;
  rowCount: number;
  headers: string[];
}

function finiteNumber(value: unknown): number | null {
  const text = String(value ?? "")
    .trim()
    .replaceAll(",", "");
  if (text === "") return 0;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function cleanText(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function assetName(description: string, symbol?: string): string | undefined {
  if (!symbol) return undefined;
  const cleaned = description
    .replace(/\s+UNSOLICITED.*$/i, "")
    .replace(/\s+CASH DIV\b.*$/i, "")
    .trim();
  return cleaned || symbol;
}

function transactionType(
  action: string,
  description: string,
  amount: number,
  interest: number,
): FirstradeTransactionType {
  const normalizedAction = action.toUpperCase();
  const normalizedDescription = description.toUpperCase();

  if (normalizedAction === "BUY") return "BUY";
  if (normalizedAction === "SELL") return "SELL";
  if (normalizedAction.includes("DIVIDEND")) return "DIVIDEND";
  if (normalizedAction.includes("INTEREST") || interest !== 0)
    return "INTEREST";
  if (normalizedAction.includes("FEE")) return "FEE";
  if (
    /ACH DEPOSIT|FUNDS RECEIVED|WIRE FUNDS RECEIVED|CONTRIBUTION/.test(
      normalizedDescription,
    )
  ) {
    return "DEPOSIT";
  }
  if (/DISBURSEMENT|WITHDRAWAL/.test(normalizedDescription)) {
    return "WITHDRAWAL";
  }
  if (amount === 0 && normalizedDescription.includes("FEE")) return "FEE";
  return "TRANSFER";
}

function transactionAmount(
  type: FirstradeTransactionType,
  amount: number,
  interest: number,
) {
  const value = interest !== 0 ? interest : amount;
  return type === "TRANSFER" ? value : Math.abs(value);
}

function parseDate(value: unknown): Date | null {
  const text = cleanText(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T12:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseFirstradeCsv(csv: string): FirstradeCsvResult {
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
      `This is not a supported Firstrade CSV. Missing columns: ${missingHeaders.join(", ")}.`,
    );
  }
  if (parsed.errors.some((error) => error.type === "Quotes")) {
    throw new Error("The Firstrade CSV contains malformed quoted values.");
  }

  const transactions: ParsedFirstradeTransaction[] = [];
  const invalidRows: FirstradeCsvResult["invalidRows"] = [];
  const duplicateOccurrences = new Map<string, number>();

  parsed.data.forEach((row, index) => {
    const quantity = finiteNumber(row.Quantity);
    const price = finiteNumber(row.Price);
    const amount = finiteNumber(row.Amount);
    const interest = finiteNumber(row.Interest);
    const commission = finiteNumber(row.Commission);
    const fee = finiteNumber(row.Fee);
    const occurredAt = parseDate(row.TradeDate);
    const action = cleanText(row.Action);
    const description = cleanText(row.Description);

    if (
      quantity === null ||
      price === null ||
      amount === null ||
      interest === null ||
      commission === null ||
      fee === null ||
      !occurredAt ||
      !action
    ) {
      invalidRows.push({
        row: index + 2,
        message: "Invalid number, trade date, or action.",
      });
      return;
    }

    const symbol = cleanText(row.Symbol).toUpperCase() || undefined;
    const type = transactionType(action, description, amount, interest);
    if ((type === "BUY" || type === "SELL") && (!symbol || quantity === 0)) {
      invalidRows.push({
        row: index + 2,
        message: "A trade must include a symbol and non-zero quantity.",
      });
      return;
    }

    const identity = requiredHeaders
      .map((header) => cleanText(row[header]))
      .join("|");
    const occurrence = (duplicateOccurrences.get(identity) ?? 0) + 1;
    duplicateOccurrences.set(identity, occurrence);
    const externalId = `ft:${createHash("sha256")
      .update(`${identity}|${occurrence}`)
      .digest("hex")}`;

    transactions.push({
      externalId,
      symbol,
      type,
      quantity: quantity === 0 ? undefined : Math.abs(quantity),
      unitPrice: price === 0 ? undefined : Math.abs(price),
      amount: transactionAmount(type, amount, interest),
      fee: Math.abs(commission) + Math.abs(fee),
      occurredAt,
      description: description || `${action} transaction`,
      assetName: assetName(description, symbol),
    });
  });

  return {
    transactions,
    invalidRows,
    contentHash: createHash("sha256").update(normalizedCsv).digest("hex"),
    rowCount: parsed.data.length,
    headers,
  };
}

export function firstradeAccountReference(fileName: string): {
  externalId: string;
  displayName: string;
} {
  const accountNumber = fileName.match(/FT_CSV_(\d+)/i)?.[1];
  if (!accountNumber) {
    return { externalId: "manual", displayName: "Firstrade Manual" };
  }
  return {
    externalId: `firstrade:${createHash("sha256")
      .update(accountNumber)
      .digest("hex")
      .slice(0, 24)}`,
    displayName: `Firstrade · •••• ${accountNumber.slice(-4)}`,
  };
}

export function maskFirstradeFileName(fileName: string): string {
  const match = fileName.match(/^(FT_CSV_)\d*(\d{4})(\.csv)$/i);
  return match ? `${match[1]}••••${match[2]}${match[3]}` : fileName;
}

export function inferFirstradeAssetType(name: string): "ETF" | "STOCK" {
  return /\bETF\b|EXCHANGE TRADED|\bISHARES\b|\bSPDR\b|VANGUARD.*INDEX/i.test(
    name,
  )
    ? "ETF"
    : "STOCK";
}
