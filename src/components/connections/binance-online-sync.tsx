"use client";

import { useEffect } from "react";
import { syncCurrentUserBinance } from "@/modules/broker-connections/actions";
import {
  ONLINE_SYNC_INTERVAL_MS,
  shouldRequestOnlineSync,
} from "@/modules/broker-connections/online-sync-policy";

interface BinanceOnlineSyncProps {
  userId: string;
  loginSessionId: string;
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The in-memory guards below still prevent duplicate requests in this tab.
  }
}

export function BinanceOnlineSync({
  userId,
  loginSessionId,
}: BinanceOnlineSyncProps) {
  useEffect(() => {
    const loginKey = `hodl:binance:last-login-session:${userId}`;
    const requestKey = `hodl:binance:last-online-sync:${userId}`;
    let disposed = false;
    let requestInFlight = false;
    let loginAttemptedInTab = false;

    const attemptSync = async () => {
      const storedTimestamp = Number(readStorage(requestKey));
      const lastRequestedAt = Number.isFinite(storedTimestamp)
        ? storedTimestamp
        : null;
      const loginPending =
        !loginAttemptedInTab && readStorage(loginKey) !== loginSessionId;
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
      writeStorage(loginKey, loginSessionId);
      writeStorage(requestKey, String(now));

      try {
        await syncCurrentUserBinance();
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
  }, [loginSessionId, userId]);

  return null;
}
