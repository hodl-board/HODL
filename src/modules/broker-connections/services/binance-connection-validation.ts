import type {
  BinanceAccount,
  BinanceApiClient,
  BinanceApiRestrictions,
} from "@/modules/broker-connections/clients/binance-api-client";

type BinanceValidationClient = Pick<
  BinanceApiClient,
  "getAccount" | "getApiRestrictions"
>;

export interface BinanceConnectionValidation {
  account: BinanceAccount;
  permissions: BinanceApiRestrictions;
}

export class BinanceConnectionConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BinanceConnectionConfigurationError";
  }
}

export async function validateBinanceConnection(
  client: BinanceValidationClient,
): Promise<BinanceConnectionValidation> {
  const [account, permissions] = await Promise.all([
    client.getAccount(),
    client.getApiRestrictions(),
  ]);

  if (!permissions.enableReading) {
    throw new BinanceConnectionConfigurationError(
      "Enable read access for this Binance API key.",
    );
  }
  if (permissions.enableSpotAndMarginTrading || permissions.enableWithdrawals) {
    throw new BinanceConnectionConfigurationError(
      "For safety, disable Spot & Margin Trading and Withdrawals on this key before connecting.",
    );
  }

  return { account, permissions };
}
