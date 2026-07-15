"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  applyOkxLivePrices,
  type OkxLivePrice,
  type OkxLiveStreamEvent,
  type OkxLiveStreamStatus,
} from "@/modules/market-prices/okx-live-prices";
import type { PortfolioHolding } from "@/modules/portfolio/types";

interface OkxLivePriceContextValue {
  prices: ReadonlyMap<string, OkxLivePrice>;
  status: OkxLiveStreamStatus;
  usdToBaseRate: number;
}

const OkxLivePriceContext = createContext<OkxLivePriceContextValue>({
  prices: new Map(),
  status: "connecting",
  usdToBaseRate: 1,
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
    () => ({ prices, status, usdToBaseRate }),
    [prices, status, usdToBaseRate],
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
  const { prices, usdToBaseRate } = useContext(OkxLivePriceContext);
  return useMemo(
    () => applyOkxLivePrices(holdings, prices, usdToBaseRate),
    [holdings, prices, usdToBaseRate],
  );
}

export function useOkxLivePriceStatus(): OkxLiveStreamStatus {
  return useContext(OkxLivePriceContext).status;
}
