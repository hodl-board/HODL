import { describe, expect, it, vi } from "vitest";
import type { OkxDataClient } from "./okx-adapter";
import { OkxAdapter } from "./okx-adapter";

function fakeClient(): OkxDataClient {
  return {
    getAccountConfig: vi.fn().mockResolvedValue({
      uid: "1",
      mainUid: "1",
      acctLv: "1",
      label: "HODL",
      ip: "",
      perm: "read_only",
      type: "0",
    }),
    getTradingBalances: vi.fn().mockResolvedValue([
      {
        totalEq: "0",
        uTime: "1700000000000",
        details: [
          {
            ccy: "BTC",
            cashBal: "0.4",
            availBal: "0.4",
            frozenBal: "0",
            eq: "0.4",
            eqUsd: "20000",
            uTime: "1700000000000",
          },
        ],
      },
    ]),
    getFundingBalances: vi.fn().mockResolvedValue([
      { ccy: "BTC", bal: "0.1", frozenBal: "0", availBal: "0.1" },
      { ccy: "USDT", bal: "100", frozenBal: "0", availBal: "100" },
    ]),
    getSpotTickers: vi
      .fn()
      .mockResolvedValue([
        {
          instId: "BTC-USDT",
          last: "50000",
          open24h: "49000",
          ts: "1700000000000",
        },
      ]),
    getFills: vi.fn().mockResolvedValue([
      {
        instId: "BTC-USDT",
        tradeId: "7",
        ordId: "6",
        billId: "5",
        side: "buy",
        fillPx: "40000",
        fillSz: "0.1",
        fee: "-0.0001",
        feeCcy: "BTC",
        fillTime: "1700000000000",
        ts: "1700000000001",
      },
    ]),
    getDeposits: vi.fn().mockResolvedValue([]),
    getWithdrawals: vi.fn().mockResolvedValue([]),
  };
}

describe("OKX adapter normalization", () => {
  it("combines trading and funding balances without duplicating an asset", async () => {
    const adapter = new OkxAdapter(fakeClient());
    const holdings = await adapter.getHoldings();
    expect(holdings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          symbol: "BTC",
          quantity: 0.5,
          marketPrice: 50000,
        }),
        expect.objectContaining({
          symbol: "USDT",
          quantity: 100,
          marketPrice: 1,
        }),
      ]),
    );
  });

  it("normalizes spot fills to USDT transactions", async () => {
    const adapter = new OkxAdapter(fakeClient());
    await expect(adapter.getTransactions()).resolves.toEqual([
      expect.objectContaining({
        externalId: "fill:BTC-USDT:7",
        symbol: "BTC",
        type: "BUY",
        quantity: 0.1,
        unitPrice: 40000,
        amount: 4000,
        fee: 5,
      }),
    ]);
  });
});
