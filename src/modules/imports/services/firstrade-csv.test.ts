import { describe, expect, it } from "vitest";
import {
  firstradeAccountReference,
  inferFirstradeAssetType,
  maskFirstradeFileName,
  parseFirstradeCsv,
} from "./firstrade-csv";

const headers =
  "Symbol,Quantity,Price,Action,Description,TradeDate,SettledDate,Interest,Amount,Commission,Fee,CUSIP,RecordType";

describe("Firstrade CSV", () => {
  it("parses trades, deposits, and dividends", () => {
    const csv = `${headers}\nVOO,1,500,BUY,VANGUARD S&P 500 ETF,2026-01-02,2026-01-03,0,-500,0,0,123,Trade\n,0,,Other,ACH DEPOSIT SEN(123),2026-01-01,2026-01-01,0,1000,0,0,,Financial\nVOO,0,,Dividend,VANGUARD S&P 500 ETF CASH DIV,2026-02-01,2026-02-01,0,3.5,0,0,123,Financial`;
    const result = parseFirstradeCsv(csv);

    expect(result.invalidRows).toHaveLength(0);
    expect(result.transactions.map((transaction) => transaction.type)).toEqual([
      "BUY",
      "DEPOSIT",
      "DIVIDEND",
    ]);
    expect(result.transactions[0]).toMatchObject({
      symbol: "VOO",
      quantity: 1,
      unitPrice: 500,
      amount: 500,
    });
  });

  it("uses a stable occurrence number for otherwise identical rows", () => {
    const row =
      "MU,1,100,BUY,MICRON TECHNOLOGY INC,2026-01-02,2026-01-03,0,-100,0,0,123,Trade";
    const result = parseFirstradeCsv(`${headers}\n${row}\n${row}`);
    expect(result.transactions[0]?.externalId).not.toBe(
      result.transactions[1]?.externalId,
    );
  });

  it("rejects unrelated CSV formats", () => {
    expect(() => parseFirstradeCsv("symbol,quantity\nVOO,1")).toThrow(
      "not a supported Firstrade CSV",
    );
  });

  it("extracts a masked account label from Firstrade filenames", () => {
    const reference = firstradeAccountReference("FT_CSV_12345678.csv");
    expect(reference.displayName).toBe("Firstrade · •••• 5678");
    expect(reference.externalId).toMatch(/^firstrade:[a-f0-9]{24}$/);
    expect(reference.externalId).not.toContain("12345678");
    expect(maskFirstradeFileName("FT_CSV_12345678.csv")).toBe(
      "FT_CSV_••••5678.csv",
    );
  });

  it("recognizes ETF descriptions", () => {
    expect(inferFirstradeAssetType("VANGUARD S&P 500 ETF")).toBe("ETF");
    expect(inferFirstradeAssetType("NVIDIA CORP")).toBe("STOCK");
  });
});
