"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  applyOkxLivePrices,
  type OkxLivePrice,
  type OkxLiveStreamEvent,
  type OkxLiveStreamStatus,
} from "@/modules/market-prices/okx-live-prices";
import { PORTFOLIO_PRICES_UPDATED_EVENT } from "@/modules/market-prices/portfolio-live-events";
import type { PortfolioHolding } from "@/modules/portfolio/types";

interface OkxLivePriceContextValue {
  prices: ReadonlyMap<string, OkxLivePrice>;
  status: OkxLiveStreamStatus;
  usdToBaseRate: number;
  storedHoldings: ReadonlyMap<string, StoredLiveHolding>;
  portfolioStatus: PortfolioPriceStatus;
  refreshedAt: string | null;
}

interface StoredLiveHolding {
  id: string;
  marketPrice: number;
  marketValue: number;
  unrealizedGain: number | null;
  dailyChange: number;
  lastUpdated: string;
}

type PortfolioPriceStatus = "refreshing" | "current" | "error";

interface PortfolioLiveResponse {
  asOf: string;
  holdings: StoredLiveHolding[];
}

const PORTFOLIO_PRICE_REFRESH_MS = 60_000;

const OkxLivePriceContext = createContext<OkxLivePriceContextValue>({
  prices: new Map(),
  status: "connecting",
  usdToBaseRate: 1,
  storedHoldings: new Map(),
  portfolioStatus: "refreshing",
  refreshedAt: null,
});

export function OkxLivePriceProvider({
  children,
  usdToBaseRate,
}: {
  children: React.ReactNode;
  usdToBaseRate: number;
}) {
  const [prices, setPrices] = useState<Map<string, OkxLivePrice>>(new Map());
  const [status, setStatus] = useState<OkxLiveStreamStatus>("connecting");
  const [storedHoldings, setStoredHoldings] = useState<
    Map<string, StoredLiveHolding>
  >(new Map());
  const [portfolioStatus, setPortfolioStatus] =
    useState<PortfolioPriceStatus>("refreshing");
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let inFlight = false;
    let refreshPending = false;
    const refresh = async () => {
      if (inFlight) {
        refreshPending = true;
        return;
      }
      if (
        disposed ||
        document.visibilityState !== "visible" ||
        !navigator.onLine
      ) {
        return;
      }
      inFlight = true;
      setPortfolioStatus((current) =>
        current === "current" ? current : "refreshing",
      );
      try {
        const response = await fetch("/api/portfolio/live", {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Portfolio price refresh failed.");
        const payload = (await response.json()) as PortfolioLiveResponse;
        if (!Array.isArray(payload.holdings))
          throw new Error("Invalid payload.");
        if (disposed) return;
        setStoredHoldings(
          new Map(payload.holdings.map((holding) => [holding.id, holding])),
        );
        setRefreshedAt(payload.asOf);
        setPortfolioStatus("current");
      } catch {
        if (!disposed) setPortfolioStatus("error");
      } finally {
        inFlight = false;
        if (refreshPending && !disposed) {
          refreshPending = false;
          void refresh();
        }
      }
    };
    const handleRefresh = () => void refresh();
    void refresh();
    const interval = window.setInterval(refresh, PORTFOLIO_PRICE_REFRESH_MS);
    window.addEventListener(PORTFOLIO_PRICES_UPDATED_EVENT, handleRefresh);
    document.addEventListener("visibilitychange", handleRefresh);
    window.addEventListener("online", handleRefresh);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      window.removeEventListener(PORTFOLIO_PRICES_UPDATED_EVENT, handleRefresh);
      document.removeEventListener("visibilitychange", handleRefresh);
      window.removeEventListener("online", handleRefresh);
    };
  }, []);

  useEffect(() => {
    const source = new EventSource("/api/market-prices/okx/stream");
    source.onmessage = (message) => {
      let event: OkxLiveStreamEvent;
      try {
        event = JSON.parse(message.data) as OkxLiveStreamEvent;
      } catch {
        return;
      }

      if (event.type === "status") {
        setStatus(event.status);
        return;
      }
      if (event.type !== "prices" || !Array.isArray(event.prices)) return;
      setPrices((current) => {
        const next = new Map(current);
        for (const price of event.prices) next.set(price.symbol, price);
        return next;
      });
    };
    source.onerror = () => setStatus("reconnecting");
    return () => source.close();
  }, []);

  const value = useMemo(
    () => ({
      prices,
      status,
      usdToBaseRate,
      storedHoldings,
      portfolioStatus,
      refreshedAt,
    }),
    [
      prices,
      status,
      usdToBaseRate,
      storedHoldings,
      portfolioStatus,
      refreshedAt,
    ],
  );
  return (
    <OkxLivePriceContext.Provider value={value}>
      {children}
    </OkxLivePriceContext.Provider>
  );
}

export function useOkxLiveHoldings(
  holdings: PortfolioHolding[],
): PortfolioHolding[] {
  const { prices, usdToBaseRate, storedHoldings } =
    useContext(OkxLivePriceContext);
  return useMemo(
    () =>
      applyOkxLivePrices(
        holdings.map((holding) => {
          const stored = storedHoldings.get(holding.id);
          return stored ? { ...holding, ...stored } : holding;
        }),
        prices,
        usdToBaseRate,
      ),
    [holdings, prices, storedHoldings, usdToBaseRate],
  );
}

export const useLiveHoldings = useOkxLiveHoldings;

export function useOkxLivePriceStatus(): OkxLiveStreamStatus {
  return useContext(OkxLivePriceContext).status;
}

export function usePortfolioLivePriceStatus() {
  const {
    portfolioStatus,
    refreshedAt,
    status: okxStatus,
  } = useContext(OkxLivePriceContext);
  return { portfolioStatus, refreshedAt, okxStatus };
}
