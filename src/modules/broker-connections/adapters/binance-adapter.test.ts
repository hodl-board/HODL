import { describe, expect, it } from "vitest";
import { BinanceAdapter } from "./binance-adapter";

describe("Binance adapter normalization", () => {
  it("combines free and locked balances and omits zero positions", async () => {
    const adapter = new BinanceAdapter({
      balances: async () => [
        { asset: "BTC", free: "0.2", locked: "0.05" },
        { asset: "ETH", free: "0", locked: "0" },
        { asset: "USDT", free: "125", locked: "0" },
      ],
    });
    const holdings = await adapter.getHoldings();
    expect(holdings).toHaveLength(2);
    expect(holdings[0]).toMatchObject({
      symbol: "BTC",
      quantity: 0.25,
      assetType: "Crypto",
    });
    expect(holdings[1]).toMatchObject({
      symbol: "USDT",
      quantity: 125,
      assetType: "Cash",
    });
  });
});
