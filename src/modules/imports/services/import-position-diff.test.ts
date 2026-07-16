import { describe, expect, it } from "vitest";
import { diffPositions } from "./import-position-diff";

describe("position import diff", () => {
  it("separates added, changed, removed, and unchanged positions", () => {
    const result = diffPositions(
      [
        { symbol: "AAPL", assetType: "STOCK", quantity: 2, averageCost: 100 },
        { symbol: "NVDA", assetType: "STOCK", quantity: 4, averageCost: 80 },
        { symbol: "VOO", assetType: "ETF", quantity: 1, averageCost: 500 },
      ],
      [
        { symbol: "AAPL", assetType: "STOCK", quantity: 3, averageCost: 100 },
        { symbol: "VOO", assetType: "ETF", quantity: 1, averageCost: 500 },
        { symbol: "QQQM", assetType: "ETF", quantity: 5, averageCost: 210 },
      ],
    );

    expect(result.added.map((item) => item.symbol)).toEqual(["QQQM"]);
    expect(result.changed).toMatchObject([
      { symbol: "AAPL", previousQuantity: 2, nextQuantity: 3 },
    ]);
    expect(result.removed.map((item) => item.symbol)).toEqual(["NVDA"]);
    expect(result.unchanged).toBe(1);
  });
});
