import "server-only";

import WebSocket from "ws";
import { getServerEnv } from "@/lib/env";
import {
  parseOkxTickerPush,
  type OkxLivePrice,
  type OkxLiveStreamEvent,
  type OkxLiveStreamStatus,
} from "@/modules/market-prices/okx-live-prices";

const BROADCAST_INTERVAL_MS = 1_000;
const HEARTBEAT_INTERVAL_MS = 20_000;
const IDLE_DISCONNECT_MS = 30_000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const SUBSCRIPTION_CHUNK_SIZE = 100;
const STABLE_ASSETS = new Set(["USD", "USDT"]);

type Listener = (event: OkxLiveStreamEvent) => void;

interface Subscriber {
  symbols: Set<string>;
  listener: Listener;
}

function cleanSymbols(symbols: Iterable<string>): Set<string> {
  return new Set(
    [...symbols]
      .map((symbol) => symbol.trim().toUpperCase())
      .filter((symbol) => /^[A-Z0-9]{1,20}$/.test(symbol)),
  );
}

function instrumentFor(symbol: string): string | null {
  return STABLE_ASSETS.has(symbol) ? null : `${symbol}-USDT`;
}

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

export class OkxLivePriceHub {
  private socket: WebSocket | null = null;
  private subscribers = new Map<number, Subscriber>();
  private subscribedInstruments = new Set<string>();
  private latestPrices = new Map<string, OkxLivePrice>();
  private dirtySymbols = new Set<string>();
  private nextSubscriberId = 1;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private broadcastTimer: ReturnType<typeof setInterval> | null = null;
  private status: OkxLiveStreamStatus = "connecting";

  constructor(private readonly url: string) {}

  subscribe(symbols: Iterable<string>, listener: Listener): () => void {
    const id = this.nextSubscriberId++;
    const normalized = cleanSymbols(symbols);
    this.subscribers.set(id, { symbols: normalized, listener });
    this.clearIdleTimer();

    listener({ type: "status", status: this.status });
    const cached = [...normalized]
      .map((symbol) => this.latestPrices.get(symbol))
      .filter((price): price is OkxLivePrice => Boolean(price));
    if (cached.length > 0) listener({ type: "prices", prices: cached });

    this.ensureStablePrices(normalized);
    this.ensureConnected();
    this.syncSubscriptions();
    this.startBroadcasting();

    return () => {
      this.subscribers.delete(id);
      this.syncSubscriptions();
      if (this.subscribers.size === 0) this.scheduleIdleDisconnect();
    };
  }

  private desiredInstruments(): Set<string> {
    const desired = new Set<string>();
    for (const subscriber of this.subscribers.values()) {
      for (const symbol of subscriber.symbols) {
        const instrument = instrumentFor(symbol);
        if (instrument) desired.add(instrument);
      }
    }
    return desired;
  }

  private ensureStablePrices(symbols: Set<string>): void {
    const updatedAt = new Date().toISOString();
    for (const symbol of symbols) {
      if (!STABLE_ASSETS.has(symbol)) continue;
      this.latestPrices.set(symbol, {
        symbol,
        instrument: `${symbol}-USDT`,
        price: 1,
        dailyChange: 0,
        updatedAt,
      });
      this.dirtySymbols.add(symbol);
    }
  }

  private ensureConnected(): void {
    if (this.subscribers.size === 0) return;
    if (this.desiredInstruments().size === 0) {
      this.setStatus("live");
      return;
    }
    if (
      this.socket?.readyState === WebSocket.CONNECTING ||
      this.socket?.readyState === WebSocket.OPEN
    ) {
      return;
    }

    this.setStatus(this.reconnectAttempts > 0 ? "reconnecting" : "connecting");
    const socket = new WebSocket(this.url);
    this.socket = socket;

    socket.on("open", () => {
      if (this.socket !== socket) return;
      this.reconnectAttempts = 0;
      this.subscribedInstruments.clear();
      this.setStatus("live");
      this.syncSubscriptions();
      this.startHeartbeat();
    });

    socket.on("message", (data) => {
      const raw = data.toString();
      if (raw === "pong") return;
      const price = parseOkxTickerPush(raw);
      if (!price) return;
      this.latestPrices.set(price.symbol, price);
      this.dirtySymbols.add(price.symbol);
    });

    socket.on("error", () => {
      socket.close();
    });

    socket.on("close", () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.subscribedInstruments.clear();
      this.stopHeartbeat();
      if (this.subscribers.size > 0) this.scheduleReconnect();
    });
  }

  private syncSubscriptions(): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    const desired = this.desiredInstruments();
    const additions = [...desired].filter(
      (instrument) => !this.subscribedInstruments.has(instrument),
    );
    const removals = [...this.subscribedInstruments].filter(
      (instrument) => !desired.has(instrument),
    );

    this.sendSubscription("subscribe", additions);
    this.sendSubscription("unsubscribe", removals);
    for (const instrument of additions)
      this.subscribedInstruments.add(instrument);
    for (const instrument of removals)
      this.subscribedInstruments.delete(instrument);
  }

  private sendSubscription(
    operation: "subscribe" | "unsubscribe",
    instruments: string[],
  ): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    for (const group of chunks(instruments, SUBSCRIPTION_CHUNK_SIZE)) {
      if (group.length === 0) continue;
      this.socket.send(
        JSON.stringify({
          op: operation,
          args: group.map((instId) => ({ channel: "tickers", instId })),
        }),
      );
    }
  }

  private startBroadcasting(): void {
    if (this.broadcastTimer) return;
    this.broadcastTimer = setInterval(
      () => this.broadcastLatestPrices(),
      BROADCAST_INTERVAL_MS,
    );
  }

  private broadcastLatestPrices(): void {
    if (this.dirtySymbols.size === 0) return;
    const dirty = new Set(this.dirtySymbols);
    this.dirtySymbols.clear();

    for (const subscriber of this.subscribers.values()) {
      const prices = [...subscriber.symbols]
        .filter((symbol) => dirty.has(symbol))
        .map((symbol) => this.latestPrices.get(symbol))
        .filter((price): price is OkxLivePrice => Boolean(price));
      if (prices.length > 0) subscriber.listener({ type: "prices", prices });
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.socket?.readyState === WebSocket.OPEN) this.socket.send("ping");
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (!this.heartbeatTimer) return;
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.subscribers.size === 0) return;
    this.setStatus("reconnecting");
    const delay = Math.min(
      1_000 * 2 ** this.reconnectAttempts,
      MAX_RECONNECT_DELAY_MS,
    );
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.ensureConnected();
    }, delay);
  }

  private setStatus(status: OkxLiveStreamStatus): void {
    if (this.status === status) return;
    this.status = status;
    for (const subscriber of this.subscribers.values()) {
      subscriber.listener({ type: "status", status });
    }
  }

  private scheduleIdleDisconnect(): void {
    this.clearIdleTimer();
    this.idleTimer = setTimeout(() => this.disconnect(), IDLE_DISCONNECT_MS);
  }

  private clearIdleTimer(): void {
    if (!this.idleTimer) return;
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private disconnect(): void {
    if (this.subscribers.size > 0) return;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.broadcastTimer) clearInterval(this.broadcastTimer);
    this.reconnectTimer = null;
    this.broadcastTimer = null;
    this.reconnectAttempts = 0;
    this.stopHeartbeat();
    this.socket?.close();
    this.socket = null;
    this.subscribedInstruments.clear();
  }
}

declare global {
  var __hodlOkxLivePriceHub: OkxLivePriceHub | undefined;
}

export function getOkxLivePriceHub(): OkxLivePriceHub {
  globalThis.__hodlOkxLivePriceHub ??= new OkxLivePriceHub(
    getServerEnv().OKX_PUBLIC_WS_URL,
  );
  return globalThis.__hodlOkxLivePriceHub;
}
