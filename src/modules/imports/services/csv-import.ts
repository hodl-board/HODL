import { createHash } from "node:crypto";
import Papa from "papaparse";
import { z } from "zod";

const holdingRowSchema = z.object({
  symbol: z
    .string()
    .trim()
    .min(1)
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(1),
  quantity: z.coerce.number().positive(),
  averageCost: z.coerce.number().nonnegative().nullable().optional(),
  currency: z.enum(["USD", "HKD", "CNY", "USDT"]),
  account: z.string().trim().min(1),
});

export type HoldingImportRow = z.infer<typeof holdingRowSchema>;

export interface CsvValidationResult {
  validRows: HoldingImportRow[];
  invalidRows: Array<{
    row: number;
    values: Record<string, string>;
    errors: string[];
  }>;
  contentHash: string;
}

export function validateHoldingsCsv(csv: string): CsvValidationResult {
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: "greedy",
  });
  const validRows: HoldingImportRow[] = [];
  const invalidRows: CsvValidationResult["invalidRows"] = [];

  parsed.data.forEach((values, index) => {
    const result = holdingRowSchema.safeParse(values);
    if (result.success) validRows.push(result.data);
    else
      invalidRows.push({
        row: index + 2,
        values,
        errors: result.error.issues.map((issue) => issue.message),
      });
  });

  return {
    validRows,
    invalidRows,
    contentHash: createHash("sha256").update(csv).digest("hex"),
  };
}

export function isDuplicateTransaction(
  existingHashes: ReadonlySet<string>,
  transaction: {
    account: string;
    type: string;
    symbol?: string;
    amount: number;
    occurredAt: string;
  },
): boolean {
  const fingerprint = createHash("sha256")
    .update(
      [
        transaction.account,
        transaction.type,
        transaction.symbol ?? "",
        transaction.amount,
        transaction.occurredAt,
      ].join("|"),
    )
    .digest("hex");
  return existingHashes.has(fingerprint);
}
