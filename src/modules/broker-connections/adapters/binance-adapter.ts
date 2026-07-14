import type {
  AccountBalance,
  BrokerAccount,
  BrokerAdapter,
  NormalizedHolding,
  NormalizedTransaction,
} from "./broker-adapter";

export interface BinanceReadClient {
  balances(): Promise<Array<{ asset: string; free: string; locked: string }>>;
}

export class BinanceAdapter implements BrokerAdapter {
  readonly broker = "Binance" as const;

  constructor(private readonly client: BinanceReadClient) {}

  async getAccounts(): Promise<BrokerAccount[]> {
    return [
      {
        externalId: "spot",
        name: "Binance Spot",
        type: "SPOT",
        currency: "USDT",
        broker: this.broker,
      },
    ];
  }

  async getHoldings(): Promise<NormalizedHolding[]> {
    const balances = await this.client.balances();
    return balances
      .map((balance) => ({
        externalAccountId: "spot",
        symbol: balance.asset,
        name: balance.asset,
        assetType:
          balance.asset === "USDT" ? ("Cash" as const) : ("Crypto" as const),
        quantity: Number(balance.free) + Number(balance.locked),
        averageCost: null,
        currency: "USDT" as const,
      }))
      .filter((holding) => holding.quantity > 0);
  }

  async getTransactions(): Promise<NormalizedTransaction[]> {
    return [];
  }

  async getBalances(): Promise<AccountBalance[]> {
    const holdings = await this.getHoldings();
    const usdt =
      holdings.find((holding) => holding.symbol === "USDT")?.quantity ?? 0;
    return [
      {
        externalAccountId: "spot",
        available: usdt,
        total: usdt,
        currency: "USDT",
      },
    ];
  }
}
