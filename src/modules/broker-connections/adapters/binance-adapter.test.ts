import { describe, expect, it } from "vitest";
import type { BinanceDataClient } from "./binance-adapter";
import { BinanceAdapter } from "./binance-adapter";

function fakeClient(): BinanceDataClient {
  return {
    getAccount: async () => ({
      accountType: "SPOT",
      canDeposit: true,
      canTrade: true,
      canWithdraw: true,
      permissions: ["SPOT"],
      updateTime: 0,
      balances: [
        { asset: "BTC", free: "0.2", locked: "0.05" },
        { asset: "ETH", free: "0", locked: "0" },
        { asset: "USDT", free: "125", locked: "0" },
      ],
    }),
    getExchangeSymbols: async () => [
      {
        symbol: "BTCUSDT",
        status: "TRADING",
        baseAsset: "BTC",
        quoteAsset: "USDT",
        isSpotTradingAllowed: true,
      },
    ],
    getAllTickers: async () => [
      {
        symbol: "BTCUSDT",
        lastPrice: "60000",
        priceChangePercent: "2.5",
      },
    ],
    getTrades: async () => [],
    getDeposits: async () => [],
    getWithdrawals: async () => [],
  };
}

describe("Binance adapter normalization", () => {
  it("combines balances, prices them, and omits zero positions", async () => {
    const adapter = new BinanceAdapter(fakeClient(), { since: new Date() });
    const holdings = await adapter.getHoldings();

    expect(holdings).toHaveLength(2);
    expect(holdings[0]).toMatchObject({
      symbol: "BTC",
      quantity: 0.25,
      marketPrice: 60000,
      dailyChange: 0.025,
      assetType: "Crypto",
    });
    expect(holdings[1]).toMatchObject({
      symbol: "USDT",
      quantity: 125,
      marketPrice: 1,
      assetType: "Cash",
    });
  });

  it("normalizes Spot trades, deposits, and completed withdrawals", async () => {
    const now = Date.now();
    const client = fakeClient();
    client.getTrades = async (_symbol, fromId = 0) =>
      fromId === 0
        ? [
            {
              symbol: "BTCUSDT",
              id: 42,
              orderId: 7,
              price: "50000",
              qty: "0.1",
              quoteQty: "5000",
              commission: "5",
              commissionAsset: "USDT",
              time: now - 3000,
              isBuyer: true,
              isMaker: false,
            },
          ]
        : [];
    client.getDeposits = async () => [
      {
        id: "deposit-1",
        amount: "0.2",
        coin: "BTC",
        status: 1,
        insertTime: now - 2000,
      },
    ];
    client.getWithdrawals = async () => [
      {
        id: "withdrawal-1",
        amount: "0.05",
        transactionFee: "0.0001",
        coin: "BTC",
        status: 6,
        applyTime: new Date(now - 1000).toISOString(),
      },
    ];

    const adapter = new BinanceAdapter(client, {
      since: new Date(now - 5000),
    });
    const transactions = await adapter.getTransactions();

    expect(transactions.map((transaction) => transaction.type)).toEqual([
      "BUY",
      "DEPOSIT",
      "WITHDRAWAL",
    ]);
    expect(transactions[0]).toMatchObject({
      externalId: "trade:BTCUSDT:42",
      symbol: "BTC",
      quantity: 0.1,
      unitPrice: 50000,
      amount: 5000,
      fee: 5,
    });
  });
});
