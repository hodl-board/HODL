"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { syncGlobalMarketPrices } from "@/modules/market-prices/actions";
import {
  readOnlineSyncStorage,
  writeOnlineSyncStorage,
} from "@/modules/broker-connections/online-sync-storage";
import { MARKET_PRICE_ONLINE_INTERVAL_MS } from "@/modules/market-prices/market-sync-policy";
import { announcePortfolioPricesUpdated } from "@/modules/market-prices/portfolio-live-events";

export function MarketPricesOnlineSync({
  userId,
  loginSessionId,
}: {
  userId: string;
  loginSessionId: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const loginKey = `hodl:market-prices:last-login-session:${userId}`;
    const requestKey = `hodl:market-prices:last-online-sync:${userId}`;
    let disposed = false;
    let requestInFlight = false;
    let loginAttemptedInTab = false;

    const attemptSync = async () => {
      if (
        disposed ||
        requestInFlight ||
        document.visibilityState !== "visible" ||
        !navigator.onLine
      ) {
        return;
      }
      const storedTimestamp = Number(readOnlineSyncStorage(requestKey));
      const lastRequestedAt = Number.isFinite(storedTimestamp)
        ? storedTimestamp
        : null;
      const loginPending =
        !loginAttemptedInTab &&
        readOnlineSyncStorage(loginKey) !== loginSessionId;
      const now = Date.now();
      if (
        !loginPending &&
        lastRequestedAt !== null &&
        now - lastRequestedAt < MARKET_PRICE_ONLINE_INTERVAL_MS
      ) {
        return;
      }

      requestInFlight = true;
      loginAttemptedInTab = true;
      writeOnlineSyncStorage(loginKey, loginSessionId);
      writeOnlineSyncStorage(requestKey, String(now));
      try {
        await syncGlobalMarketPrices();
        announcePortfolioPricesUpdated();
        router.refresh();
      } finally {
        if (!disposed) requestInFlight = false;
      }
    };

    const handleAvailabilityChange = () => void attemptSync();
    void attemptSync();
    const intervalId = window.setInterval(
      handleAvailabilityChange,
      MARKET_PRICE_ONLINE_INTERVAL_MS,
    );
    document.addEventListener("visibilitychange", handleAvailabilityChange);
    window.addEventListener("online", handleAvailabilityChange);

    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      document.removeEventListener(
        "visibilitychange",
        handleAvailabilityChange,
      );
      window.removeEventListener("online", handleAvailabilityChange);
    };
  }, [loginSessionId, router, userId]);

  return null;
}
