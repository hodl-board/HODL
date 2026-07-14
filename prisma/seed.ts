import {
  AssetType,
  BrokerType,
  ConnectionStatus,
  Currency,
  PrismaClient,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.upsert({
    where: { email: "demo@hodl.local" },
    update: {},
    create: {
      id: "demo-user",
      email: "demo@hodl.local",
      name: "Demo Investor",
      baseCurrency: Currency.USD,
    },
  });

  const brokers = [
    {
      id: "connection-binance",
      broker: BrokerType.BINANCE,
      displayName: "Binance",
      status: ConnectionStatus.CONNECTED,
    },
    {
      id: "connection-schwab",
      broker: BrokerType.SCHWAB,
      displayName: "Schwab",
      status: ConnectionStatus.CONNECTED,
    },
    {
      id: "connection-firstrade",
      broker: BrokerType.FIRSTRADE,
      displayName: "Firstrade",
      status: ConnectionStatus.DISCONNECTED,
    },
  ];

  for (const broker of brokers) {
    await prisma.brokerConnection.upsert({
      where: { id: broker.id },
      update: { status: broker.status },
      create: { ...broker, userId: user.id },
    });
  }

  const accounts = [
    {
      id: "account-binance",
      brokerConnectionId: "connection-binance",
      externalId: "spot",
      name: "Binance Spot",
      accountType: "SPOT",
      currency: Currency.USDT,
    },
    {
      id: "account-schwab",
      brokerConnectionId: "connection-schwab",
      externalId: "demo-schwab",
      name: "Schwab Brokerage",
      accountType: "BROKERAGE",
      currency: Currency.USD,
    },
    {
      id: "account-firstrade",
      brokerConnectionId: "connection-firstrade",
      externalId: "manual-firstrade",
      name: "Firstrade Individual",
      accountType: "BROKERAGE",
      currency: Currency.USD,
    },
  ];

  for (const account of accounts) {
    await prisma.investmentAccount.upsert({
      where: { id: account.id },
      update: {},
      create: { ...account, userId: user.id },
    });
  }

  const assets = [
    {
      id: "asset-btc",
      symbol: "BTC",
      name: "Bitcoin",
      type: AssetType.CRYPTO,
      currency: Currency.USDT,
    },
    {
      id: "asset-eth",
      symbol: "ETH",
      name: "Ethereum",
      type: AssetType.CRYPTO,
      currency: Currency.USDT,
    },
    {
      id: "asset-nvda",
      symbol: "NVDA",
      name: "NVIDIA Corporation",
      type: AssetType.STOCK,
      currency: Currency.USD,
    },
    {
      id: "asset-voo",
      symbol: "VOO",
      name: "Vanguard S&P 500 ETF",
      type: AssetType.ETF,
      currency: Currency.USD,
    },
    {
      id: "asset-aapl",
      symbol: "AAPL",
      name: "Apple Inc.",
      type: AssetType.STOCK,
      currency: Currency.USD,
    },
  ];

  for (const asset of assets) {
    await prisma.asset.upsert({
      where: { id: asset.id },
      update: {},
      create: asset,
    });
  }

  const holdings = [
    {
      id: "holding-btc",
      accountId: "account-binance",
      assetId: "asset-btc",
      quantity: "0.24",
      averageCost: "58420",
      marketPrice: "66750",
      marketValue: "16020",
      unrealizedGain: "1999.2",
      currency: Currency.USDT,
    },
    {
      id: "holding-eth",
      accountId: "account-binance",
      assetId: "asset-eth",
      quantity: "3.2",
      averageCost: "2950",
      marketPrice: "3540",
      marketValue: "11328",
      unrealizedGain: "1888",
      currency: Currency.USDT,
    },
    {
      id: "holding-nvda",
      accountId: "account-schwab",
      assetId: "asset-nvda",
      quantity: "68",
      averageCost: "121.4",
      marketPrice: "155.6",
      marketValue: "10580.8",
      unrealizedGain: "2325.6",
      currency: Currency.USD,
    },
    {
      id: "holding-voo",
      accountId: "account-schwab",
      assetId: "asset-voo",
      quantity: "18",
      averageCost: "498",
      marketPrice: "545.2",
      marketValue: "9813.6",
      unrealizedGain: "849.6",
      currency: Currency.USD,
    },
    {
      id: "holding-aapl",
      accountId: "account-firstrade",
      assetId: "asset-aapl",
      quantity: "32",
      averageCost: "198.4",
      marketPrice: "231.5",
      marketValue: "7408",
      unrealizedGain: "1059.2",
      currency: Currency.USD,
    },
  ];

  for (const holding of holdings) {
    await prisma.holding.upsert({
      where: { id: holding.id },
      update: {
        marketPrice: holding.marketPrice,
        marketValue: holding.marketValue,
      },
      create: { ...holding, sourceUpdatedAt: new Date() },
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error(
      "Seed failed",
      error instanceof Error ? error.message : "Unknown error",
    );
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());
