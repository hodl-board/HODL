import type {
  OkxAccountConfig,
  OkxApiClient,
} from "@/modules/broker-connections/clients/okx-api-client";

type OkxValidationClient = Pick<
  OkxApiClient,
  "getAccountConfig" | "getTradingBalances"
>;

export interface OkxConnectionValidation {
  config: OkxAccountConfig;
  permissions: {
    read: boolean;
    trade: boolean;
    withdraw: boolean;
    ipRestricted: boolean;
  };
}

export class OkxConnectionConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OkxConnectionConfigurationError";
  }
}

export async function validateOkxConnection(
  client: OkxValidationClient,
): Promise<OkxConnectionValidation> {
  const config = await client.getAccountConfig();
  const values = new Set(
    config.perm
      .split(",")
      .map((permission) => permission.trim().toLowerCase())
      .filter(Boolean),
  );
  const permissions = {
    read: values.has("read_only") || values.has("read"),
    trade: values.has("trade"),
    withdraw: values.has("withdraw"),
    ipRestricted: config.ip.trim().length > 0,
  };

  if (!permissions.read) {
    throw new OkxConnectionConfigurationError(
      "Enable Read permission for this OKX API key.",
    );
  }
  if (permissions.trade || permissions.withdraw) {
    throw new OkxConnectionConfigurationError(
      "For safety, create an OKX API key with Read permission only. Disable Trade and Withdraw.",
    );
  }

  // Confirms that the read permission reaches the trading account, not only config.
  await client.getTradingBalances();
  return { config, permissions };
}
