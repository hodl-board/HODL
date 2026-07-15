import { describe, expect, it } from "vitest";
import {
  ONLINE_SYNC_INTERVAL_MS,
  shouldRequestOnlineSync,
} from "./online-sync-policy";

const baseInput = {
  now: ONLINE_SYNC_INTERVAL_MS,
  lastRequestedAt: 0,
  loginPending: false,
  pageVisible: true,
  browserOnline: true,
  requestInFlight: false,
};

describe("online Binance sync policy", () => {
  it("requests one immediate sync for a new login session", () => {
    expect(
      shouldRequestOnlineSync({
        ...baseInput,
        now: 1,
        lastRequestedAt: 0,
        loginPending: true,
      }),
    ).toBe(true);
  });

  it("waits fifteen minutes between online syncs", () => {
    expect(
      shouldRequestOnlineSync({
        ...baseInput,
        now: ONLINE_SYNC_INTERVAL_MS - 1,
      }),
    ).toBe(false);
    expect(shouldRequestOnlineSync(baseInput)).toBe(true);
  });

  it("does not sync while the page is hidden or the browser is offline", () => {
    expect(shouldRequestOnlineSync({ ...baseInput, pageVisible: false })).toBe(
      false,
    );
    expect(
      shouldRequestOnlineSync({ ...baseInput, browserOnline: false }),
    ).toBe(false);
  });

  it("does not start a duplicate request while one is running", () => {
    expect(
      shouldRequestOnlineSync({ ...baseInput, requestInFlight: true }),
    ).toBe(false);
  });
});
