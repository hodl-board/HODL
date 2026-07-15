import { createHash } from "node:crypto";
import Papa from "papaparse";
import type { AssetType } from "@prisma/client";

const requiredHeaders = [
  "Symbol",
  "Description",
  "Qty (Quantity)",
  "Price",
  "Mkt Val (Market Value)",
  "Day Chng % (Day Change %)",
  "Cost Basis",
  "Gain $ (Gain/Loss $)",
  "Asset Type",
] as const;

export interface SchwabPositionRow {
  symbol: string;
  name: string;
  assetType: AssetType;
  quantity: number;
  price: number;
  marketValue: number;
  averageCost: number | null;
  unrealizedGain: number | null;
  dailyChange: number;
}

export interface SchwabPositionsCsvResult {
  positions: SchwabPositionRow[];
  cashBalance: number;
  invalidRows: Array<{ row: number; message: string }>;
  contentHash: string;
  rowCount: number;
  headers: string[];
  account: {
    externalId: string;
    displayName: string;
    accountType: string;
  };
  asOf: Date;
}

function cleanText(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function numeric(value: unknown): number | null {
  const text = cleanText(value);
  if (!text || text === "--" || text === "N/A") return null;
  const negative = /^\(.*\)$/.test(text);
  const parsed = Number(text.replaceAll(",", "").replace(/[$%()]/g, ""));
  if (!Number.isFinite(parsed)) return null;
  return negative ? -parsed : parsed;
}

function percent(value: unknown): number {
  const parsed = numeric(value);
  return parsed === null ? 0 : parsed / 100;
}

function parseNewYorkDate(value: string): Date | null {
  const match = value.match(
    /^(\d{1,2}):(\d{2})\s+(AM|PM)\s+ET,\s+(\d{4})\/(\d{2})\/(\d{2})$/i,
  );
  if (!match) return null;
  const [, hourText, minuteText, meridiem, yearText, monthText, dayText] =
    match;
  let hour = Number(hourText);
  if (meridiem?.toUpperCase() === "PM" && hour !== 12) hour += 12;
  if (meridiem?.toUpperCase() === "AM" && hour === 12) hour = 0;
  const localAsUtc = Date.UTC(
    Number(yearText),
    Number(monthText) - 1,
    Number(dayText),
    hour,
    Number(minuteText),
  );
  const guess = new Date(localAsUtc);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(guess);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value);
  const displayedAsUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
  );
  return new Date(localAsUtc - (displayedAsUtc - localAsUtc));
}

export function schwabCsvAccountReference(
  accountTypeValue: string,
  accountDigitsValue: string,
) {
  const accountType = cleanText(accountTypeValue);
  const digits = cleanText(accountDigitsValue);
  if (!accountType || !digits) {
    throw new Error("The Schwab account name is invalid.");
  }
  return {
    externalId: `schwab:csv:${createHash("sha256")
      .update(`${accountType}:${digits}`)
      .digest("hex")
      .slice(0, 24)}`,
    displayName: `Schwab ${accountType} · ••• ${digits}`,
    accountType,
  };
}

function accountReference(metadata: string) {
  const match = metadata.match(
    /^Positions for account\s+(.+?)\s+\.\.\.(\d+)\s+as of\s+(.+)$/i,
  );
  if (!match) {
    throw new Error("The Schwab CSV account header could not be recognized.");
  }
  const accountType = cleanText(match[1]);
  const digits = match[2] ?? "";
  const asOf = parseNewYorkDate(cleanText(match[3]));
  if (!accountType || !digits || !asOf) {
    throw new Error("The Schwab account name or snapshot time is invalid.");
  }
  return { ...schwabCsvAccountReference(accountType, digits), asOf };
}

function assetType(value: string): AssetType {
  if (/ETF|CLOSED END FUND/i.test(value)) return "ETF";
  if (/CASH|MONEY MARKET/i.test(value)) return "CASH";
  if (/BOND|FIXED INCOME/i.test(value)) return "BOND";
  if (/EQUITY|STOCK/i.test(value)) return "STOCK";
  return "OTHER";
}

export function parseSchwabPositionsCsv(csv: string): SchwabPositionsCsvResult {
  const normalizedCsv = csv.replace(/^\uFEFF/, "");
  const lines = normalizedCsv.split(/\r?\n/);
  const metadata = cleanText(lines.find((line) => line.trim()) ?? "").replace(
    /^"|"$/g,
    "",
  );
  const reference = accountReference(metadata);
  const headerIndex = lines.findIndex((line) =>
    /^"?Symbol"?,/.test(line.trim()),
  );
  if (headerIndex < 0) {
    throw new Error("This is not a supported Schwab positions CSV.");
  }
  const parsed = Papa.parse<Record<string, string>>(
    lines.slice(headerIndex).join("\n"),
    {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (header) => header.trim(),
    },
  );
  const headers = parsed.meta.fields ?? [];
  const missingHeaders = requiredHeaders.filter(
    (header) => !headers.includes(header),
  );
  if (missingHeaders.length > 0) {
    throw new Error(
      `This is not a supported Schwab positions CSV. Missing columns: ${missingHeaders.join(", ")}.`,
    );
  }

  const positions: SchwabPositionRow[] = [];
  const invalidRows: SchwabPositionsCsvResult["invalidRows"] = [];
  let cashBalance = 0;

  parsed.data.forEach((row, index) => {
    const symbol = cleanText(row.Symbol);
    if (!symbol || /^Positions Total$/i.test(symbol)) return;
    const rowNumber = headerIndex + index + 2;
    const rowAssetType = assetType(cleanText(row["Asset Type"]));
    const marketValue = numeric(row["Mkt Val (Market Value)"]);
    if (rowAssetType === "CASH" || /^Cash & Cash Investments$/i.test(symbol)) {
      if (marketValue === null) {
        invalidRows.push({ row: rowNumber, message: "Cash value is invalid." });
      } else {
        cashBalance += marketValue;
        positions.push({
          symbol: "USD",
          name: "US Dollar",
          assetType: "CASH",
          quantity: marketValue,
          price: 1,
          marketValue,
          averageCost: 1,
          unrealizedGain: 0,
          dailyChange: 0,
        });
      }
      return;
    }

    const quantity = numeric(row["Qty (Quantity)"]);
    const price = numeric(row.Price);
    const costBasis = numeric(row["Cost Basis"]);
    const gain = numeric(row["Gain $ (Gain/Loss $)"]);
    if (
      quantity === null ||
      quantity <= 0 ||
      price === null ||
      price <= 0 ||
      marketValue === null
    ) {
      invalidRows.push({
        row: rowNumber,
        message: "Position quantity, price, or market value is invalid.",
      });
      return;
    }
    positions.push({
      symbol: symbol.toUpperCase(),
      name: cleanText(row.Description) || symbol,
      assetType: rowAssetType,
      quantity,
      price,
      marketValue,
      averageCost: costBasis === null ? null : costBasis / quantity,
      unrealizedGain:
        gain ?? (costBasis === null ? null : marketValue - costBasis),
      dailyChange: percent(row["Day Chng % (Day Change %)"]),
    });
  });

  return {
    positions,
    cashBalance,
    invalidRows,
    contentHash: createHash("sha256").update(normalizedCsv).digest("hex"),
    rowCount: parsed.data.filter(
      (row) => cleanText(row.Symbol) && !/^Positions Total$/i.test(row.Symbol),
    ).length,
    headers,
    account: {
      externalId: reference.externalId,
      displayName: reference.displayName,
      accountType: reference.accountType,
    },
    asOf: reference.asOf,
  };
}
