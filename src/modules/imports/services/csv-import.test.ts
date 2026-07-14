import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { isDuplicateTransaction, validateHoldingsCsv } from "./csv-import";

describe("CSV import", () => {
  it("separates valid and invalid rows", () => {
    const csv =
      "symbol,name,quantity,averageCost,currency,account\naapl,Apple Inc.,3,190,USD,Main\n,Missing,0,12,USD,Main";
    const result = validateHoldingsCsv(csv);
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0]?.symbol).toBe("AAPL");
    expect(result.invalidRows).toHaveLength(1);
    expect(result.invalidRows[0]?.row).toBe(3);
  });

  it("detects a duplicate transaction from a stable fingerprint", () => {
    const transaction = {
      account: "Main",
      type: "BUY",
      symbol: "AAPL",
      amount: 300,
      occurredAt: "2026-01-01",
    };
    const fingerprint = createHash("sha256")
      .update("Main|BUY|AAPL|300|2026-01-01")
      .digest("hex");
    expect(isDuplicateTransaction(new Set([fingerprint]), transaction)).toBe(
      true,
    );
  });
});
