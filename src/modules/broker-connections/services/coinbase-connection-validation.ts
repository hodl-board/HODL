import type {
  CoinbaseApiClient,
  CoinbaseKeyPermissions,
} from "@/modules/broker-connections/clients/coinbase-api-client";

type CoinbaseValidationClient = Pick<
  CoinbaseApiClient,
  "getKeyPermissions" | "getAccounts"
>;

export interface CoinbaseConnectionValidation {
  keyPermissions: CoinbaseKeyPermissions;
  permissions: {
    read: boolean;
    trade: boolean;
    withdraw: boolean;
    receive: boolean;
    ipRestricted: boolean;
  };
}

export class CoinbaseConnectionConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CoinbaseConnectionConfigurationError";
  }
}

export async function validateCoinbaseConnection(
  client: CoinbaseValidationClient,
): Promise<CoinbaseConnectionValidation> {
  const keyPermissions = await client.getKeyPermissions();
  const permissions = {
    read: keyPermissions.can_view,
    trade: keyPermissions.can_trade,
    withdraw: keyPermissions.can_transfer,
    receive: keyPermissions.can_receive,
    // Coinbase does not expose the configured IP allowlist through this endpoint.
    ipRestricted: false,
  };
  if (!permissions.read) {
    throw new CoinbaseConnectionConfigurationError(
      "Enable View permission for this Coinbase API key.",
    );
  }
  if (permissions.trade || permissions.withdraw) {
    throw new CoinbaseConnectionConfigurationError(
      "For safety, create a Coinbase API key with View permission only. Disable Trade and Transfer.",
    );
  }

  // Confirms that the key can read the consumer account, not only key metadata.
  await client.getAccounts();
  return { keyPermissions, permissions };
}
