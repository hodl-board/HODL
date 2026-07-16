"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { syncCurrentUserBinance } from "@/modules/broker-connections/actions";
import {
  ONLINE_SYNC_INTERVAL_MS,
  shouldRequestOnlineSync,
} from "@/modules/broker-connections/online-sync-policy";
import {
  readOnlineSyncStorage,
  writeOnlineSyncStorage,
} from "@/modules/broker-connections/online-sync-storage";
import { announcePortfolioPricesUpdated } from "@/modules/market-prices/portfolio-live-events";

interface BinanceOnlineSyncProps {
  userId: string;
  loginSessionId: string;
}

export function BinanceOnlineSync({
  userId,
  loginSessionId,
}: BinanceOnlineSyncProps) {
  const router = useRouter();
  useEffect(() => {
    const loginKey = `hodl:binance:last-login-session:${userId}`;
    const requestKey = `hodl:binance:last-online-sync:${userId}`;
    let disposed = false;
    let requestInFlight = false;
    let loginAttemptedInTab = false;

    const attemptSync = async () => {
      const storedTimestamp = Number(readOnlineSyncStorage(requestKey));
      const lastRequestedAt = Number.isFinite(storedTimestamp)
        ? storedTimestamp
        : null;
      const loginPending =
        !loginAttemptedInTab &&
        readOnlineSyncStorage(loginKey) !== loginSessionId;
      const now = Date.now();

      if (
        !shouldRequestOnlineSync({
          now,
          lastRequestedAt,
          loginPending,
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
        await syncCurrentUserBinance();
        announcePortfolioPricesUpdated();
        router.refresh();
      } finally {
        if (!disposed) requestInFlight = false;
      }
    };

    const handleAvailabilityChange = () => {
      void attemptSync();
    };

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
