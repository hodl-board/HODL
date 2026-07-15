import { describe, expect, it } from "vitest";
import { parseSchwabTransactionsCsv } from "./schwab-transactions-csv";

const csv = `"Date","Action","Symbol","Description","Quantity","Price","Fees & Comm","Amount"
"07/09/2026","Sell","MU","MICRON TECHNOLOGY INC","0.0952","$1015.8343","","$96.71"
"07/07/2026","Buy","QQQM","INVESCO NASDAQ 100 ETF","1.0371","$291.187","","-$301.99"
"07/02/2026","Wire Received","","FOREIGN CURRENCY DEPOSIT","","","","$12.73"
"06/26/2026","NRA Tax Adj","NVDA","NVIDIA CORP","","","","-$0.01"
"06/26/2026","Qualified Dividend","NVDA","NVIDIA CORP","","","","$0.12"
"07/01/2026 as of 06/30/2026","MoneyLink Transfer","","Bank transfer","","","","$761.99"`;

describe("Schwab transactions CSV", () => {
  it("parses the account from the filename and normalizes transaction types", () => {
    const parsed = parseSchwabTransactionsCsv(
      "Individual_XXX571_Transactions_20260714-233135.csv",
      csv,
    );
    expect(parsed.account).toMatchObject({
      displayName: "Schwab Individual · ••• 571",
      accountType: "Individual",
    });
    expect(parsed.transactions.map((transaction) => transaction.type)).toEqual([
      "SELL",
      "BUY",
      "DEPOSIT",
      "FEE",
      "DIVIDEND",
      "DEPOSIT",
    ]);
    expect(parsed.transactions[1]).toMatchObject({
      symbol: "QQQM",
      quantity: 1.0371,
      unitPrice: 291.187,
      amount: 301.99,
    });
  });

  it("creates stable but distinct IDs for identical rows", () => {
    const duplicated = `${csv}\n${csv.split("\n")[1]}`;
    const parsed = parseSchwabTransactionsCsv(
      "Individual_XXX571_Transactions_20260714-233135.csv",
      duplicated,
    );
    expect(
      new Set(parsed.transactions.map((item) => item.externalId)).size,
    ).toBe(parsed.transactions.length);
  });
});
