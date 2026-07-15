import type {
  OkxAccountConfig,
  OkxDeposit,
  OkxFill,
  OkxFundingBalance,
  OkxTicker,
  OkxTradingBalance,
  OkxWithdrawal,
} from "@/modules/broker-connections/clients/okx-api-client";
import type {
  AccountBalance,
  BrokerAccount,
  BrokerAdapter,
  NormalizedHolding,
  NormalizedTransaction,
} from "./broker-adapter";

const PAGE_SIZE = 100;
const SUCCESSFUL_DEPOSIT = "2";
const COMPLETED_WITHDRAWAL = "2";

export interface OkxDataClient {
  getAccountConfig(): Promise<OkxAccountConfig>;
  getTradingBalances(): Promise<OkxTradingBalance[]>;
  getFundingBalances(): Promise<OkxFundingBalance[]>;
  getSpotTickers(): Promise<OkxTicker[]>;
  getFills(params?: { after?: string; begin?: number }): Promise<OkxFill[]>;
  getDeposits(params?: { after?: string }): Promise<OkxDeposit[]>;
  getWithdrawals(params?: { after?: string }): Promise<OkxWithdrawal[]>;
}

interface OkxAdapterOptions {
  since?: Date;
}

interface OkxSnapshot {
  config: OkxAccountConfig;
  holdings: NormalizedHolding[];
  transactions: NormalizedTransaction[];
}

function numeric(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function prices(tickers: OkxTicker[]): Map<string, OkxTicker> {
  return new Map(tickers.map((ticker) => [ticker.instId, ticker]));
}

function assetPrice(
  asset: string,
  tickers: Map<string, OkxTicker>,
): { price: number; dailyChange: number } {
  if (["USDT", "USDC", "USD"].includes(asset)) {
    return { price: 1, dailyChange: 0 };
  }

  const direct = tickers.get(`${asset}-USDT`);
  if (direct) {
    const last = numeric(direct.last);
    const open = numeric(direct.open24h);
    return {
      price: last,
      dailyChange: open > 0 ? last / open - 1 : 0,
    };
  }

  const inverse = tickers.get(`USDT-${asset}`);
  if (inverse && numeric(inverse.last) > 0) {
    const last = numeric(inverse.last);
    const open = numeric(inverse.open24h);
    return {
      price: 1 / last,
      dailyChange: open > 0 ? open / last - 1 : 0,
    };
  }

  const bridge = tickers.get(`${asset}-BTC`);
  const btc = tickers.get("BTC-USDT");
  if (bridge && btc) {
    const bridgeLast = numeric(bridge.last);
    const btcLast = numeric(btc.last);
    const bridgeOpen = numeric(bridge.open24h);
    const btcOpen = numeric(btc.open24h);
    return {
      price: bridgeLast * btcLast,
      dailyChange:
        bridgeOpen > 0 && btcOpen > 0
          ? (bridgeLast * btcLast) / (bridgeOpen * btcOpen) - 1
          : 0,
    };
  }

  return { price: 0, dailyChange: 0 };
}

function splitInstrument(instId: string): [string, string] | null {
  const parts = instId.split("-");
  return parts.length === 2 && parts[0] && parts[1]
    ? [parts[0], parts[1]]
    : null;
}

export class OkxAdapter implements BrokerAdapter {
  readonly broker = "OKX" as const;
  private snapshotPromise?: Promise<OkxSnapshot>;

  constructor(
    private readonly client: OkxDataClient,
    private readonly options: OkxAdapterOptions = {},
  ) {}

  private async getAllFills(): Promise<OkxFill[]> {
    const result: OkxFill[] = [];
    let after: string | undefined;
    const begin = this.options.since?.getTime();
    for (let pageNumber = 0; pageNumber < 100; pageNumber += 1) {
      const page = await this.client.getFills({ after, begin });
      result.push(...page);
      const last = page.at(-1);
      if (page.length < PAGE_SIZE || !last?.billId || last.billId === after)
        break;
      after = last.billId;
    }
    return result;
  }

  private async getWalletHistory(): Promise<{
    deposits: OkxDeposit[];
    withdrawals: OkxWithdrawal[];
  }> {
    const deposits: OkxDeposit[] = [];
    const withdrawals: OkxWithdrawal[] = [];
    let depositAfter: string | undefined;
    let withdrawalAfter: string | undefined;

    for (let pageNumber = 0; pageNumber < 100; pageNumber += 1) {
      const [depositPage, withdrawalPage] = await Promise.all([
        this.client.getDeposits({ after: depositAfter }),
        this.client.getWithdrawals({ after: withdrawalAfter }),
      ]);
      const filteredDeposits = this.options.since
        ? depositPage.filter(
            (item) => numeric(item.ts) >= this.options.since!.getTime(),
          )
        : depositPage;
      const filteredWithdrawals = this.options.since
        ? withdrawalPage.filter(
            (item) => numeric(item.ts) >= this.options.since!.getTime(),
          )
        : withdrawalPage;
      deposits.push(...filteredDeposits);
      withdrawals.push(...filteredWithdrawals);

      const lastDeposit = depositPage.at(-1);
      const lastWithdrawal = withdrawalPage.at(-1);
      const depositDone =
        depositPage.length < PAGE_SIZE ||
        !lastDeposit?.ts ||
        lastDeposit.ts === depositAfter ||
        (this.options.since !== undefined &&
          numeric(lastDeposit.ts) < this.options.since.getTime());
      const withdrawalDone =
        withdrawalPage.length < PAGE_SIZE ||
        !lastWithdrawal?.ts ||
        lastWithdrawal.ts === withdrawalAfter ||
        (this.options.since !== undefined &&
          numeric(lastWithdrawal.ts) < this.options.since.getTime());
      if (depositDone && withdrawalDone) break;
      if (!depositDone) depositAfter = lastDeposit?.ts;
      if (!withdrawalDone) withdrawalAfter = lastWithdrawal?.ts;
    }
    return { deposits, withdrawals };
  }

  private async loadSnapshot(): Promise<OkxSnapshot> {
    const [config, trading, funding, tickerList, fills, wallet] =
      await Promise.all([
        this.client.getAccountConfig(),
        this.client.getTradingBalances(),
        this.client.getFundingBalances(),
        this.client.getSpotTickers(),
        this.getAllFills(),
        this.getWalletHistory(),
      ]);
    const tickerPrices = prices(tickerList);
    const quantities = new Map<string, number>();
    for (const detail of trading.flatMap((balance) => balance.details)) {
      const quantity = numeric(detail.eq || detail.cashBal);
      if (quantity !== 0) {
        quantities.set(
          detail.ccy,
          (quantities.get(detail.ccy) ?? 0) + quantity,
        );
      }
    }
    for (const balance of funding) {
      const quantity = numeric(balance.bal);
      if (quantity !== 0) {
        quantities.set(
          balance.ccy,
          (quantities.get(balance.ccy) ?? 0) + quantity,
        );
      }
    }

    const trades: NormalizedTransaction[] = fills.flatMap((fill) => {
      const instrument = splitInstrument(fill.instId);
      if (!instrument) return [];
      const [baseAsset, quoteAsset] = instrument;
      const quotePrice = assetPrice(quoteAsset, tickerPrices).price;
      const feePrice = assetPrice(fill.feeCcy, tickerPrices).price;
      const quantity = numeric(fill.fillSz);
      const unitPrice = numeric(fill.fillPx) * quotePrice;
      return [
        {
          externalId: `fill:${fill.instId}:${fill.tradeId || fill.billId}`,
          externalAccountId: "main",
          symbol: baseAsset,
          type: fill.side === "buy" ? ("BUY" as const) : ("SELL" as const),
          quantity,
          unitPrice,
          amount: quantity * unitPrice,
          fee: Math.abs(numeric(fill.fee)) * feePrice,
          currency: "USDT" as const,
          occurredAt: new Date(numeric(fill.fillTime || fill.ts)),
          description: `${fill.instId} · OKX fill ${fill.tradeId || fill.billId}`,
        },
      ];
    });

    const deposits: NormalizedTransaction[] = wallet.deposits
      .filter((item) => item.state === SUCCESSFUL_DEPOSIT)
      .map((item) => ({
        externalId: `deposit:${item.depId || item.txId || item.ts}`,
        externalAccountId: "main",
        symbol: item.ccy,
        type: "DEPOSIT",
        quantity: numeric(item.amt),
        amount: 0,
        fee: 0,
        currency: "USDT",
        occurredAt: new Date(numeric(item.ts)),
        description: `OKX deposit${item.chain ? ` · ${item.chain}` : ""}`,
      }));
    const withdrawals: NormalizedTransaction[] = wallet.withdrawals
      .filter((item) => item.state === COMPLETED_WITHDRAWAL)
      .map((item) => ({
        externalId: `withdrawal:${item.wdId || item.txId || item.ts}`,
        externalAccountId: "main",
        symbol: item.ccy,
        type: "WITHDRAWAL",
        quantity: numeric(item.amt),
        amount: 0,
        fee: numeric(item.fee),
        currency: "USDT",
        occurredAt: new Date(numeric(item.ts)),
        description: `OKX withdrawal${item.chain ? ` · ${item.chain}` : ""}`,
      }));
    const transactions = [...trades, ...deposits, ...withdrawals].sort(
      (a, b) => a.occurredAt.getTime() - b.occurredAt.getTime(),
    );

    const buys = new Map<string, { quantity: number; cost: number }>();
    for (const trade of trades) {
      if (trade.type !== "BUY" || !trade.symbol || !trade.quantity) continue;
      const current = buys.get(trade.symbol) ?? { quantity: 0, cost: 0 };
      current.quantity += trade.quantity;
      current.cost += trade.amount + trade.fee;
      buys.set(trade.symbol, current);
    }
    const holdings = [...quantities.entries()].map<NormalizedHolding>(
      ([symbol, quantity]) => {
        const market = assetPrice(symbol, tickerPrices);
        const bought = buys.get(symbol);
        return {
          externalAccountId: "main",
          symbol,
          name: symbol,
          assetType: ["USDT", "USDC", "USD"].includes(symbol)
            ? "Cash"
            : "Crypto",
          quantity,
          averageCost:
            bought && bought.quantity > 0
              ? bought.cost / bought.quantity
              : null,
          marketPrice: market.price,
          dailyChange: market.dailyChange,
          currency: "USDT",
        };
      },
    );
    return { config, holdings, transactions };
  }

  private snapshot(): Promise<OkxSnapshot> {
    this.snapshotPromise ??= this.loadSnapshot();
    return this.snapshotPromise;
  }

  async getAccounts(): Promise<BrokerAccount[]> {
    const { config } = await this.snapshot();
    return [
      {
        externalId: "main",
        name: "OKX Account",
        type: config.type === "0" ? "Main account" : "Sub-account",
        currency: "USDT",
        broker: this.broker,
      },
    ];
  }

  async getHoldings(): Promise<NormalizedHolding[]> {
    return (await this.snapshot()).holdings;
  }

  async getTransactions(): Promise<NormalizedTransaction[]> {
    return (await this.snapshot()).transactions;
  }

  async getBalances(): Promise<AccountBalance[]> {
    const holdings = await this.getHoldings();
    return [
      {
        externalAccountId: "main",
        available:
          holdings.find((holding) => holding.symbol === "USDT")?.quantity ?? 0,
        total: holdings.reduce(
          (sum, holding) => sum + holding.quantity * holding.marketPrice,
          0,
        ),
        currency: "USDT",
      },
    ];
  }
}
