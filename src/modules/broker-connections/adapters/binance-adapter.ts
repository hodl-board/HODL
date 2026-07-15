import type {
  BinanceAccount,
  BinanceDeposit,
  BinanceSymbolInfo,
  BinanceTicker,
  BinanceTrade,
  BinanceWithdrawal,
} from "@/modules/broker-connections/clients/binance-api-client";
import type {
  AccountBalance,
  BrokerAccount,
  BrokerAdapter,
  NormalizedHolding,
  NormalizedTransaction,
} from "./broker-adapter";

const BINANCE_LAUNCH = new Date("2017-07-14T00:00:00.000Z");
const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;
const SUCCESSFUL_DEPOSIT = 1;
const COMPLETED_WITHDRAWAL = 6;

export interface BinanceDataClient {
  getAccount(): Promise<BinanceAccount>;
  getExchangeSymbols(): Promise<BinanceSymbolInfo[]>;
  getAllTickers(): Promise<BinanceTicker[]>;
  getTrades(symbol: string, fromId?: number): Promise<BinanceTrade[]>;
  getDeposits(params: {
    startTime: number;
    endTime: number;
    offset: number;
  }): Promise<BinanceDeposit[]>;
  getWithdrawals(params: {
    startTime: number;
    endTime: number;
    offset: number;
  }): Promise<BinanceWithdrawal[]>;
}

interface BinanceAdapterOptions {
  since?: Date;
  knownAssets?: string[];
  tradeCursors?: Record<string, number>;
}

interface BinanceSnapshot {
  account: BinanceAccount;
  holdings: NormalizedHolding[];
  transactions: NormalizedTransaction[];
  tradeCursors: Record<string, number>;
}

function numeric(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function withdrawalDate(value: BinanceWithdrawal): Date {
  const timestamp = value.completeTime || value.applyTime;
  const normalized = timestamp.includes("T")
    ? timestamp
    : `${timestamp.replace(" ", "T")}Z`;
  return new Date(normalized);
}

function tickerMap(tickers: BinanceTicker[]): Map<string, BinanceTicker> {
  return new Map(tickers.map((ticker) => [ticker.symbol, ticker]));
}

function assetPrice(
  asset: string,
  tickers: Map<string, BinanceTicker>,
): { price: number; dailyChange: number } {
  if (asset === "USDT") return { price: 1, dailyChange: 0 };

  const direct = tickers.get(`${asset}USDT`);
  if (direct) {
    return {
      price: numeric(direct.lastPrice),
      dailyChange: numeric(direct.priceChangePercent) / 100,
    };
  }

  const inverse = tickers.get(`USDT${asset}`);
  if (inverse && numeric(inverse.lastPrice) > 0) {
    return {
      price: 1 / numeric(inverse.lastPrice),
      dailyChange: -numeric(inverse.priceChangePercent) / 100,
    };
  }

  const bridge = tickers.get(`${asset}BTC`);
  const btc = tickers.get("BTCUSDT");
  if (bridge && btc) {
    const bridgeChange = numeric(bridge.priceChangePercent) / 100;
    const btcChange = numeric(btc.priceChangePercent) / 100;
    return {
      price: numeric(bridge.lastPrice) * numeric(btc.lastPrice),
      dailyChange: (1 + bridgeChange) * (1 + btcChange) - 1,
    };
  }

  return { price: 0, dailyChange: 0 };
}

export class BinanceAdapter implements BrokerAdapter {
  readonly broker = "Binance" as const;
  private snapshotPromise?: Promise<BinanceSnapshot>;

  constructor(
    private readonly client: BinanceDataClient,
    private readonly options: BinanceAdapterOptions = {},
  ) {}

  private async getWalletHistory(): Promise<{
    deposits: BinanceDeposit[];
    withdrawals: BinanceWithdrawal[];
  }> {
    const deposits: BinanceDeposit[] = [];
    const withdrawals: BinanceWithdrawal[] = [];
    const end = Date.now();
    let start = Math.max(
      BINANCE_LAUNCH.getTime(),
      this.options.since?.getTime() ?? BINANCE_LAUNCH.getTime(),
    );

    while (start <= end) {
      const windowEnd = Math.min(end, start + NINETY_DAYS_MS - 1);
      let offset = 0;

      while (true) {
        const [depositPage, withdrawalPage] = await Promise.all([
          this.client.getDeposits({
            startTime: start,
            endTime: windowEnd,
            offset,
          }),
          this.client.getWithdrawals({
            startTime: start,
            endTime: windowEnd,
            offset,
          }),
        ]);
        deposits.push(...depositPage);
        withdrawals.push(...withdrawalPage);
        if (depositPage.length < 1000 && withdrawalPage.length < 1000) break;
        offset += 1000;
      }

      start = windowEnd + 1;
    }

    return { deposits, withdrawals };
  }

  private async getAllTrades(
    symbols: BinanceSymbolInfo[],
  ): Promise<{ trades: BinanceTrade[]; cursors: Record<string, number> }> {
    const trades: BinanceTrade[] = [];
    const cursors = { ...this.options.tradeCursors };

    for (const { symbol } of symbols) {
      let fromId = (cursors[symbol] ?? -1) + 1;

      while (true) {
        const page = await this.client.getTrades(symbol, fromId);
        if (page.length === 0) break;
        trades.push(...page);
        const lastId = page.at(-1)?.id;
        if (lastId === undefined) break;
        cursors[symbol] = Math.max(cursors[symbol] ?? -1, lastId);
        if (page.length < 1000) break;
        fromId = lastId + 1;
      }
    }

    return { trades, cursors };
  }

  private async loadSnapshot(): Promise<BinanceSnapshot> {
    const [account, symbols, tickers, walletHistory] = await Promise.all([
      this.client.getAccount(),
      this.client.getExchangeSymbols(),
      this.client.getAllTickers(),
      this.getWalletHistory(),
    ]);
    const prices = tickerMap(tickers);
    const nonZeroBalances = account.balances.filter(
      (balance) => numeric(balance.free) + numeric(balance.locked) > 0,
    );
    const knownAssets = new Set([
      ...(this.options.knownAssets ?? []),
      ...nonZeroBalances.map((balance) => balance.asset),
      ...walletHistory.deposits.map((deposit) => deposit.coin),
      ...walletHistory.withdrawals.map((withdrawal) => withdrawal.coin),
    ]);
    const relevantSymbols = symbols.filter(
      (symbol) =>
        symbol.status === "TRADING" &&
        symbol.isSpotTradingAllowed !== false &&
        knownAssets.has(symbol.baseAsset),
    );
    const { trades, cursors } = await this.getAllTrades(relevantSymbols);
    const symbolsByName = new Map(
      symbols.map((symbol) => [symbol.symbol, symbol]),
    );

    const normalizedTrades: NormalizedTransaction[] = trades.flatMap(
      (trade) => {
        const market = symbolsByName.get(trade.symbol);
        if (!market) return [];
        const quotePrice = assetPrice(market.quoteAsset, prices).price;
        const unitPrice = numeric(trade.price) * quotePrice;
        const quantity = numeric(trade.qty);
        const commissionPrice = assetPrice(trade.commissionAsset, prices).price;

        return [
          {
            externalId: `trade:${trade.symbol}:${trade.id}`,
            externalAccountId: "spot",
            symbol: market.baseAsset,
            type: trade.isBuyer ? ("BUY" as const) : ("SELL" as const),
            quantity,
            unitPrice,
            amount: numeric(trade.quoteQty) * quotePrice,
            fee: numeric(trade.commission) * commissionPrice,
            currency: "USDT" as const,
            occurredAt: new Date(trade.time),
            description: `${trade.symbol} · Binance trade ${trade.id}`,
          },
        ];
      },
    );

    const deposits: NormalizedTransaction[] = walletHistory.deposits
      .filter((deposit) => deposit.status === SUCCESSFUL_DEPOSIT)
      .map((deposit) => ({
        externalId: `deposit:${deposit.id || deposit.txId || deposit.insertTime}`,
        externalAccountId: "spot",
        symbol: deposit.coin,
        type: "DEPOSIT",
        quantity: numeric(deposit.amount),
        amount: 0,
        fee: 0,
        currency: "USDT",
        occurredAt: new Date(deposit.insertTime),
        description: `Binance deposit${deposit.network ? ` · ${deposit.network}` : ""}`,
      }));

    const withdrawals: NormalizedTransaction[] = walletHistory.withdrawals
      .filter((withdrawal) => withdrawal.status === COMPLETED_WITHDRAWAL)
      .map((withdrawal) => ({
        externalId: `withdrawal:${withdrawal.id}`,
        externalAccountId: "spot",
        symbol: withdrawal.coin,
        type: "WITHDRAWAL",
        quantity: numeric(withdrawal.amount),
        amount: 0,
        fee: numeric(withdrawal.transactionFee),
        currency: "USDT",
        occurredAt: withdrawalDate(withdrawal),
        description: `Binance withdrawal${withdrawal.network ? ` · ${withdrawal.network}` : ""}`,
      }));

    const transactions = [
      ...normalizedTrades,
      ...deposits,
      ...withdrawals,
    ].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());

    const tradeHistory = new Map<string, NormalizedTransaction[]>();
    for (const transaction of normalizedTrades) {
      if (!transaction.symbol) continue;
      const entries = tradeHistory.get(transaction.symbol) ?? [];
      entries.push(transaction);
      tradeHistory.set(transaction.symbol, entries);
    }

    const holdings = nonZeroBalances.map<NormalizedHolding>((balance) => {
      const quantity = numeric(balance.free) + numeric(balance.locked);
      const market = assetPrice(balance.asset, prices);
      let totalBought = 0;
      let totalCost = 0;
      for (const transaction of tradeHistory.get(balance.asset) ?? []) {
        if (transaction.type !== "BUY" || !transaction.quantity) continue;
        totalBought += transaction.quantity;
        totalCost += transaction.amount + transaction.fee;
      }
      const averageCost = totalBought > 0 ? totalCost / totalBought : null;

      return {
        externalAccountId: "spot",
        symbol: balance.asset,
        name: balance.asset,
        assetType: balance.asset === "USDT" ? "Cash" : "Crypto",
        quantity,
        averageCost,
        marketPrice: market.price,
        dailyChange: market.dailyChange,
        currency: "USDT",
      };
    });

    return { account, holdings, transactions, tradeCursors: cursors };
  }

  private snapshot(): Promise<BinanceSnapshot> {
    this.snapshotPromise ??= this.loadSnapshot();
    return this.snapshotPromise;
  }

  async getAccounts(): Promise<BrokerAccount[]> {
    const { account } = await this.snapshot();
    return [
      {
        externalId: "spot",
        name: "Binance Spot",
        type: account.accountType || "SPOT",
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
    const usdt = holdings.find((holding) => holding.symbol === "USDT");
    return [
      {
        externalAccountId: "spot",
        available: usdt?.quantity ?? 0,
        total: holdings.reduce(
          (sum, holding) => sum + holding.quantity * holding.marketPrice,
          0,
        ),
        currency: "USDT",
      },
    ];
  }

  async getTradeCursors(): Promise<Record<string, number>> {
    return (await this.snapshot()).tradeCursors;
  }
}
