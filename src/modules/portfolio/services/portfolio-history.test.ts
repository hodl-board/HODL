import { describe, expect, it } from "vitest";
import { buildConsolidatedPortfolioHistory } from "./portfolio-history";

describe("consolidated portfolio history", () => {
  it("carries unsynchronized account values forward", () => {
    const history = buildConsolidatedPortfolioHistory(
      [
        {
          accountId: "schwab",
          capturedAt: new Date("2026-01-01T10:00:00.000Z"),
          value: 100,
        },
        {
          accountId: "okx",
          capturedAt: new Date("2026-01-01T11:00:00.000Z"),
          value: 50,
        },
        {
          accountId: "schwab",
          capturedAt: new Date("2026-01-02T10:00:00.000Z"),
          value: 110,
        },
      ],
      165,
      new Date("2026-01-03T12:00:00.000Z"),
    );

    expect(history).toEqual([
      { date: "2026-01-01", value: 150 },
      { date: "2026-01-02", value: 160 },
      { date: "2026-01-03", value: 165 },
    ]);
  });

  it("keeps only the latest snapshot for an account on a date", () => {
    const history = buildConsolidatedPortfolioHistory(
      [
        {
          accountId: "binance",
          capturedAt: new Date("2026-01-01T10:00:00.000Z"),
          value: 100,
        },
        {
          accountId: "binance",
          capturedAt: new Date("2026-01-01T12:00:00.000Z"),
          value: 120,
        },
      ],
      125,
      new Date("2026-01-02T12:00:00.000Z"),
    );

    expect(history).toEqual([
      { date: "2026-01-01", value: 120 },
      { date: "2026-01-02", value: 125 },
    ]);
  });

  it("does not double-count legacy portfolio snapshots", () => {
    const history = buildConsolidatedPortfolioHistory(
      [
        {
          accountId: null,
          capturedAt: new Date("2026-01-01T09:00:00.000Z"),
          value: 999,
        },
        {
          accountId: "okx",
          capturedAt: new Date("2026-01-01T10:00:00.000Z"),
          value: 50,
        },
      ],
      55,
      new Date("2026-01-02T12:00:00.000Z"),
    );

    expect(history[0]).toEqual({ date: "2026-01-01", value: 50 });
  });

  it("does not present incomplete account history as portfolio performance", () => {
    const history = buildConsolidatedPortfolioHistory(
      [
        {
          accountId: "binance",
          capturedAt: new Date("2026-01-01T10:00:00.000Z"),
          value: 875,
        },
        {
          accountId: "schwab",
          capturedAt: new Date("2026-01-01T11:00:00.000Z"),
          value: 1020,
        },
      ],
      7360,
      new Date("2026-01-02T12:00:00.000Z"),
      ["binance", "schwab", "firstrade"],
    );

    expect(history).toEqual([{ date: "2026-01-02", value: 7360 }]);
  });

  it("keeps valid history when a new account is connected later", () => {
    const history = buildConsolidatedPortfolioHistory(
      [
        {
          accountId: "schwab",
          capturedAt: new Date("2026-01-01T10:00:00.000Z"),
          value: 100,
        },
        {
          accountId: "firstrade",
          capturedAt: new Date("2026-01-01T11:00:00.000Z"),
          value: 50,
        },
        {
          accountId: "schwab",
          capturedAt: new Date("2026-01-02T10:00:00.000Z"),
          value: 110,
        },
        {
          accountId: "binance",
          capturedAt: new Date("2026-01-03T10:00:00.000Z"),
          value: 75,
        },
      ],
      250,
      new Date("2026-01-04T12:00:00.000Z"),
      ["schwab", "firstrade", "binance"],
    );

    expect(history).toEqual([
      { date: "2026-01-01", value: 150 },
      { date: "2026-01-02", value: 160 },
      { date: "2026-01-03", value: 235 },
      { date: "2026-01-04", value: 250 },
    ]);
  });

  it("ignores snapshots from inactive accounts", () => {
    const history = buildConsolidatedPortfolioHistory(
      [
        {
          accountId: "active",
          capturedAt: new Date("2026-01-01T10:00:00.000Z"),
          value: 100,
        },
        {
          accountId: "closed",
          capturedAt: new Date("2026-01-01T11:00:00.000Z"),
          value: 999,
        },
      ],
      105,
      new Date("2026-01-02T12:00:00.000Z"),
      ["active"],
    );

    expect(history).toEqual([
      { date: "2026-01-01", value: 100 },
      { date: "2026-01-02", value: 105 },
    ]);
  });
});
