"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { syncCurrentUserCoinbase } from "@/modules/broker-connections/coinbase-actions";
import {
  ONLINE_SYNC_INTERVAL_MS,
  shouldRequestOnlineSync,
} from "@/modules/broker-connections/online-sync-policy";
import {
  readOnlineSyncStorage,
  writeOnlineSyncStorage,
} from "@/modules/broker-connections/online-sync-storage";
import { announcePortfolioPricesUpdated } from "@/modules/market-prices/portfolio-live-events";

export function CoinbaseOnlineSync({
  userId,
  loginSessionId,
}: {
  userId: string;
  loginSessionId: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const loginKey = `hodl:coinbase:last-login-session:${userId}`;
    const requestKey = `hodl:coinbase:last-online-sync:${userId}`;
    let disposed = false;
    let requestInFlight = false;
    let loginAttemptedInTab = false;
    const attemptSync = async () => {
      const storedTimestamp = Number(readOnlineSyncStorage(requestKey));
      const now = Date.now();
      if (
        !shouldRequestOnlineSync({
          now,
          lastRequestedAt: Number.isFinite(storedTimestamp)
            ? storedTimestamp
            : null,
          loginPending:
            !loginAttemptedInTab &&
            readOnlineSyncStorage(loginKey) !== loginSessionId,
          pageVisible: document.visibilityState === "visible",
          browserOnline: navigator.onLine,
          requestInFlight,
        })
      ) {
        return;
      }
      requestInFlight = true;
      loginAttemptedInTab = true;
      writeOnlineSyncStorage(loginKey, loginSessionId);
      writeOnlineSyncStorage(requestKey, String(now));
      try {
        await syncCurrentUserCoinbase();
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
      ONLINE_SYNC_INTERVAL_MS,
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
