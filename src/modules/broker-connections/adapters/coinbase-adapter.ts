import type {
  CoinbaseAccount,
  CoinbaseTransaction,
} from "@/modules/broker-connections/clients/coinbase-api-client";
import type {
  AccountBalance,
  BrokerAccount,
  BrokerAdapter,
  NormalizedHolding,
  NormalizedTransaction,
} from "./broker-adapter";

const TRANSACTION_CONCURRENCY = 4;

export interface CoinbaseDataClient {
  getAccounts(): Promise<CoinbaseAccount[]>;
  getTransactions(
    accountId: string,
    since?: Date,
  ): Promise<CoinbaseTransaction[]>;
  getUsdExchangeRates(): Promise<Record<string, string>>;
}

interface CoinbaseAdapterOptions {
  since?: Date;
}

interface CoinbaseSnapshot {
  holdings: NormalizedHolding[];
  transactions: NormalizedTransaction[];
}

function numeric(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function usdPrice(symbol: string, rates: Record<string, string>): number {
  if (symbol === "USD") return 1;
  const rate = numeric(rates[symbol]);
  return rate > 0 ? 1 / rate : 0;
}

function usdAmount(
  money: { amount: string; currency: string } | undefined,
  rates: Record<string, string>,
): number {
  if (!money) return 0;
  return numeric(money.amount) * usdPrice(money.currency, rates);
}

function normalizedType(
  transaction: CoinbaseTransaction,
): NormalizedTransaction["type"] {
  if (transaction.type === "advanced_trade_fill") {
    return transaction.advanced_trade_fill?.order_side.toUpperCase() === "SELL"
      ? "SELL"
      : "BUY";
  }
  if (transaction.type === "buy") return "BUY";
  if (transaction.type === "sell") return "SELL";
  if (transaction.type === "trade") {
    return numeric(transaction.amount.amount) < 0 ? "SELL" : "BUY";
  }
  if (transaction.type === "send") {
    const signedAmount = numeric(transaction.amount.amount);
    if (signedAmount > 0) return "DEPOSIT";
    if (signedAmount < 0) return "WITHDRAWAL";
    return "TRANSFER";
  }
  if (
    [
      "earn_payout",
      "inflation_reward",
      "staking_reward",
      "incentives_rewards_payout",
    ].includes(transaction.type)
  ) {
    return "STAKING_REWARD";
  }
  if (["fiat_deposit", "intx_deposit", "receive"].includes(transaction.type)) {
    return "DEPOSIT";
  }
  if (
    ["fiat_withdrawal", "intx_withdrawal", "vault_withdrawal"].includes(
      transaction.type,
    )
  ) {
    return "WITHDRAWAL";
  }
  if (["subscription", "retail_simple_dust"].includes(transaction.type)) {
    return "FEE";
  }
  return "TRANSFER";
}

function normalizeTransaction(
  transaction: CoinbaseTransaction,
  accountSymbol: string,
  rates: Record<string, string>,
): NormalizedTransaction | null {
  if (transaction.status !== "completed") return null;
  const occurredAt = new Date(transaction.created_at);
  if (!Number.isFinite(occurredAt.getTime())) return null;

  const fill = transaction.advanced_trade_fill;
  const [fillBase, fillQuote] = fill?.product_id.split("-") ?? [];
  if (fill && fillBase && accountSymbol !== fillBase) return null;
  const symbol = fillBase || transaction.amount.currency || accountSymbol;
  const quantity = Math.abs(numeric(transaction.amount.amount));
  const nativeValue = Math.abs(usdAmount(transaction.native_amount, rates));
  const fillPrice =
    numeric(fill?.fill_price) * usdPrice(fillQuote || "USD", rates);
  const unitPrice =
    fillPrice > 0
      ? fillPrice
      : quantity > 0
        ? nativeValue / quantity
        : undefined;
  const networkFee = Math.abs(
    usdAmount(transaction.network?.transaction_fee, rates),
  );
  const commission =
    Math.abs(numeric(fill?.commission)) * usdPrice(fillQuote || "USD", rates);
  const type = normalizedType(transaction);

  return {
    externalId: transaction.id,
    externalAccountId: "main",
    symbol,
    type,
    quantity: quantity > 0 ? quantity : undefined,
    unitPrice:
      (type === "BUY" || type === "SELL") && unitPrice && unitPrice > 0
        ? unitPrice
        : undefined,
    amount:
      (type === "BUY" || type === "SELL") && unitPrice && quantity > 0
        ? quantity * unitPrice
        : nativeValue,
    fee: commission + networkFee,
    currency: "USD",
    occurredAt,
    description:
      transaction.details?.title ||
      transaction.description ||
      `Coinbase ${transaction.type.replaceAll("_", " ")}`,
  };
}

async function allTransactions(
  client: CoinbaseDataClient,
  accounts: CoinbaseAccount[],
  since?: Date,
): Promise<
  Array<{ account: CoinbaseAccount; transactions: CoinbaseTransaction[] }>
> {
  const result: Array<{
    account: CoinbaseAccount;
    transactions: CoinbaseTransaction[];
  }> = [];
  for (
    let start = 0;
    start < accounts.length;
    start += TRANSACTION_CONCURRENCY
  ) {
    const batch = accounts.slice(start, start + TRANSACTION_CONCURRENCY);
    result.push(
      ...(await Promise.all(
        batch.map(async (account) => ({
          account,
          transactions: await client.getTransactions(account.id, since),
        })),
      )),
    );
  }
  return result;
}

export class CoinbaseAdapter implements BrokerAdapter {
  readonly broker = "Coinbase" as const;
  private snapshotPromise?: Promise<CoinbaseSnapshot>;

  constructor(
    private readonly client: CoinbaseDataClient,
    private readonly options: CoinbaseAdapterOptions = {},
  ) {}

  private async loadSnapshot(): Promise<CoinbaseSnapshot> {
    const [accounts, rates] = await Promise.all([
      this.client.getAccounts(),
      this.client.getUsdExchangeRates(),
    ]);
    const quantities = new Map<
      string,
      { quantity: number; name: string; assetType: "Crypto" | "Cash" }
    >();
    for (const account of accounts) {
      const symbol = account.currency.code.toUpperCase();
      const quantity = numeric(account.balance.amount);
      if (quantity === 0) continue;
      const current = quantities.get(symbol);
      quantities.set(symbol, {
        quantity: (current?.quantity ?? 0) + quantity,
        name: account.currency.name || current?.name || symbol,
        assetType: account.currency.type === "fiat" ? "Cash" : "Crypto",
      });
    }

    const accountTransactions = await allTransactions(
      this.client,
      accounts,
      this.options.since,
    );
    const transactionMap = new Map<string, NormalizedTransaction>();
    for (const { account, transactions } of accountTransactions) {
      for (const transaction of transactions) {
        const normalized = normalizeTransaction(
          transaction,
          account.currency.code.toUpperCase(),
          rates,
        );
        if (normalized && !transactionMap.has(normalized.externalId)) {
          transactionMap.set(normalized.externalId, normalized);
        }
      }
    }
    const transactions = [...transactionMap.values()].sort(
      (a, b) => a.occurredAt.getTime() - b.occurredAt.getTime(),
    );
    const holdings = [...quantities.entries()].map<NormalizedHolding>(
      ([symbol, value]) => {
        const price = usdPrice(symbol, rates);
        return {
          externalAccountId: "main",
          symbol,
          name: value.name,
          assetType: value.assetType,
          quantity: value.quantity,
          averageCost: null,
          marketPrice: price,
          dailyChange: 0,
          currency: "USD",
        };
      },
    );
    return { holdings, transactions };
  }

  private snapshot(): Promise<CoinbaseSnapshot> {
    this.snapshotPromise ??= this.loadSnapshot();
    return this.snapshotPromise;
  }

  async getAccounts(): Promise<BrokerAccount[]> {
    return [
      {
        externalId: "main",
        name: "Coinbase Account",
        type: "Coinbase consumer account",
        currency: "USD",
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
          holdings.find((holding) => holding.symbol === "USD")?.quantity ?? 0,
        total: holdings.reduce(
          (sum, holding) => sum + holding.quantity * holding.marketPrice,
          0,
        ),
        currency: "USD",
      },
    ];
  }
}
