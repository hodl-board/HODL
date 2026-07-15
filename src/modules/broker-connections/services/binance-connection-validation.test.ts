import { describe, expect, it, vi } from "vitest";
import type {
  BinanceAccount,
  BinanceApiRestrictions,
} from "@/modules/broker-connections/clients/binance-api-client";
import {
  BinanceConnectionConfigurationError,
  validateBinanceConnection,
} from "./binance-connection-validation";

const account: BinanceAccount = {
  accountType: "SPOT",
  canDeposit: true,
  canTrade: false,
  canWithdraw: false,
  permissions: [],
  updateTime: 0,
  balances: [],
};

const readOnlyPermissions: BinanceApiRestrictions = {
  enableReading: true,
  enableSpotAndMarginTrading: false,
  enableWithdrawals: false,
  ipRestrict: true,
};

function client(permissions = readOnlyPermissions) {
  return {
    getAccount: vi.fn().mockResolvedValue(account),
    getApiRestrictions: vi.fn().mockResolvedValue(permissions),
  };
}

describe("Binance connection validation", () => {
  it("accepts a readable Spot account even when permissions is empty", async () => {
    await expect(validateBinanceConnection(client())).resolves.toEqual({
      account,
      permissions: readOnlyPermissions,
    });
  });

  it("rejects a key without read access", async () => {
    await expect(
      validateBinanceConnection(
        client({ ...readOnlyPermissions, enableReading: false }),
      ),
    ).rejects.toThrow(BinanceConnectionConfigurationError);
  });

  it("rejects trading or withdrawal permissions", async () => {
    await expect(
      validateBinanceConnection(
        client({
          ...readOnlyPermissions,
          enableSpotAndMarginTrading: true,
        }),
      ),
    ).rejects.toThrow("disable Spot & Margin Trading and Withdrawals");
  });
});
