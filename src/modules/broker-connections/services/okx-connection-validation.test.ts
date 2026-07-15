import { describe, expect, it, vi } from "vitest";
import {
  OkxConnectionConfigurationError,
  validateOkxConnection,
} from "./okx-connection-validation";

function client(perm: string) {
  return {
    getAccountConfig: vi.fn().mockResolvedValue({
      uid: "1",
      mainUid: "1",
      acctLv: "1",
      label: "HODL",
      ip: "1.2.3.4",
      perm,
      type: "0",
    }),
    getTradingBalances: vi.fn().mockResolvedValue([]),
  };
}

describe("OKX connection validation", () => {
  it("accepts an IP-bound read-only key", async () => {
    await expect(
      validateOkxConnection(client("read_only")),
    ).resolves.toMatchObject({
      permissions: {
        read: true,
        trade: false,
        withdraw: false,
        ipRestricted: true,
      },
    });
  });

  it("rejects keys that can trade", async () => {
    await expect(
      validateOkxConnection(client("read_only,trade")),
    ).rejects.toBeInstanceOf(OkxConnectionConfigurationError);
  });
});
