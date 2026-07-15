import { describe, expect, it } from "vitest";
import { parseSchwabPositionsCsv } from "./schwab-positions-csv";

const header =
  '"Symbol","Description","Qty (Quantity)","Price","Price Chng $ (Price Change $)","Price Chng % (Price Change %)","Mkt Val (Market Value)","Day Chng $ (Day Change $)","Day Chng % (Day Change %)","Cost Basis","Gain $ (Gain/Loss $)","Gain % (Gain/Loss %)","Reinvest?","Reinvest Capital Gains?","Asset Type",';

describe("Schwab positions CSV", () => {
  it("parses account metadata, positions, and cash", () => {
    const csv = `"Positions for account Individual ...123 as of 11:12 PM ET, 2026/07/14"\n\n${header}\n"NVDA","NVIDIA CORP","1.5","200","0","0%","$300","$0","0%","$270","$30","11.11%","No","N/A","Equity",\n"QQQM","INVESCO NASDAQ 100 ETF","2","300","0","0%","$600","$0","0%","$500","$100","20%","No","N/A","ETFs & Closed End Funds",\n"Cash & Cash Investments","--","--","--","--","--","$50","$0","0%","--","--","--","--","--","Cash and Money Market",\n"Positions Total","","--","--","--","--","$950","$0","0%","$770","$130","0%","--","--","--",`;
    const result = parseSchwabPositionsCsv(csv);

    expect(result.account.displayName).toBe("Schwab Individual · ••• 123");
    expect(result.account.externalId).not.toContain("123");
    expect(result.asOf.toISOString()).toBe("2026-07-15T03:12:00.000Z");
    expect(result.invalidRows).toHaveLength(0);
    expect(result.cashBalance).toBe(50);
    expect(result.positions).toHaveLength(3);
    expect(result.positions[0]).toMatchObject({
      symbol: "NVDA",
      assetType: "STOCK",
      quantity: 1.5,
      averageCost: 180,
      unrealizedGain: 30,
    });
    expect(result.positions[1]?.assetType).toBe("ETF");
    expect(result.positions[2]?.assetType).toBe("CASH");
  });

  it("rejects unrelated CSV files", () => {
    expect(() => parseSchwabPositionsCsv("Symbol,Qty\nNVDA,1")).toThrow(
      "account header",
    );
  });
});
