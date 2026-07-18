import { describe, expect, it } from "vitest";
import {
  parseTransactionBroker,
  parseTransactionPage,
  parseTransactionSearch,
  parseTransactionSort,
  parseTransactionType,
} from "@/modules/portfolio/services/transaction-query";

describe("transaction query parsing", () => {
  it("accepts valid pagination and filter values", () => {
    expect(parseTransactionPage("3")).toBe(3);
    expect(parseTransactionBroker("Schwab")).toBe("Schwab");
    expect(parseTransactionType("Dividend")).toBe("Dividend");
  });

  it("falls back safely for invalid values", () => {
    expect(parseTransactionPage("-1")).toBe(1);
    expect(parseTransactionPage("2.5")).toBe(1);
    expect(parseTransactionPage("3abc")).toBe(1);
    expect(parseTransactionBroker("Unknown")).toBe("all");
    expect(parseTransactionType("Trade")).toBe("all");
  });

  it("normalizes and limits search text", () => {
    expect(parseTransactionSearch("  QQQM  ")).toBe("QQQM");
    expect(parseTransactionSearch("a".repeat(120))).toHaveLength(100);
  });

  it("accepts supported sorting and falls back to newest first", () => {
    expect(parseTransactionSort("amount-desc")).toBe("amount-desc");
    expect(parseTransactionSort("date-asc")).toBe("date-asc");
    expect(parseTransactionSort("unknown")).toBe("date-desc");
  });
});
