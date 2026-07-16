import { describe, expect, it } from "vitest";
import { CoinbaseAdapter, type CoinbaseDataClient } from "./coinbase-adapter";

function client(): CoinbaseDataClient {
  return {
    async getAccounts() {
      return [
        {
          id: "btc-wallet",
          name: "BTC Wallet",
          primary: true,
          type: "wallet",
          currency: { code: "BTC", name: "Bitcoin", type: "crypto" },
          balance: { amount: "0.5", currency: "BTC" },
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
        {
          id: "btc-vault",
          name: "BTC Vault",
          primary: false,
          type: "vault",
          currency: { code: "BTC", name: "Bitcoin", type: "crypto" },
          balance: { amount: "0.25", currency: "BTC" },
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ];
    },
    async getTransactions(accountId) {
      if (accountId !== "btc-wallet") return [];
      return [
        {
          id: "fill-1",
          type: "advanced_trade_fill",
          status: "completed",
          amount: { amount: "0.1", currency: "BTC" },
          native_amount: { amount: "10000", currency: "USD" },
          created_at: "2026-01-02T00:00:00Z",
          advanced_trade_fill: {
            fill_price: "100000",
            product_id: "BTC-USD",
            order_id: "order-1",
            commission: "10",
            order_side: "BUY",
          },
        },
      ];
    },
    async getUsdExchangeRates() {
      return { USD: "1", BTC: "0.00001" };
    },
  };
}

describe("Coinbase adapter", () => {
  it("aggregates the same asset across Coinbase wallets", async () => {
    const adapter = new CoinbaseAdapter(client());
    const [holding] = await adapter.getHoldings();
    expect(holding).toMatchObject({ symbol: "BTC", quantity: 0.75 });
    expect(holding?.marketPrice).toBeCloseTo(100000);
  });

  it("normalizes Advanced Trade fills with USD value and commission", async () => {
    const adapter = new CoinbaseAdapter(client());
    expect(await adapter.getTransactions()).toEqual([
      expect.objectContaining({
        externalId: "fill-1",
        symbol: "BTC",
        type: "BUY",
        quantity: 0.1,
        unitPrice: 100000,
        amount: 10000,
        fee: 10,
      }),
    ]);
  });

  it("uses the signed Coinbase send amount to distinguish receipts from withdrawals", async () => {
    const dataClient = client();
    dataClient.getTransactions = async (accountId) => {
      if (accountId !== "btc-wallet") return [];
      return [
        {
          id: "incoming-send",
          type: "send",
          status: "completed",
          amount: { amount: "0.00001000", currency: "BTC" },
          native_amount: { amount: "0.64", currency: "USD" },
          created_at: "2026-07-16T08:13:41Z",
        },
        {
          id: "outgoing-send",
          type: "send",
          status: "completed",
          amount: { amount: "-0.00002000", currency: "BTC" },
          native_amount: { amount: "-1.28", currency: "USD" },
          created_at: "2026-07-16T09:13:41Z",
        },
      ];
    };

    expect(await new CoinbaseAdapter(dataClient).getTransactions()).toEqual([
      expect.objectContaining({
        externalId: "incoming-send",
        type: "DEPOSIT",
        quantity: 0.00001,
        amount: 0.64,
      }),
      expect.objectContaining({
        externalId: "outgoing-send",
        type: "WITHDRAWAL",
        quantity: 0.00002,
        amount: 1.28,
      }),
    ]);
  });
});
