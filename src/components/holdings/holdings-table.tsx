"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useLiveHoldings,
  useOkxLivePriceStatus,
  usePortfolioLivePriceStatus,
} from "@/components/market-prices/okx-live-price-provider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatPercent, formatQuantity } from "@/lib/format";
import { cn } from "@/lib/utils";
import { calculateDailyGainAmount } from "@/modules/portfolio/services/performance";
import type { PortfolioHolding } from "@/modules/portfolio/types";
import { useI18n } from "@/i18n/context";

type SortKey = "symbol" | "marketValue" | "dailyChange" | "gain";

function AssetIcon({ symbol }: { symbol: string }) {
  const colors: Record<string, string> = {
    BTC: "bg-amber-400/15 text-amber-800 dark:text-amber-300",
    ETH: "bg-indigo-400/15 text-indigo-300",
    NVDA: "bg-emerald-400/15 text-emerald-700 dark:text-emerald-300",
    VOO: "bg-sky-400/15 text-sky-300",
    AAPL: "bg-zinc-300/15 text-zinc-200",
    USD: "bg-primary/15 text-primary",
  };
  return (
    <span
      className={cn(
        "grid size-8 place-items-center rounded-full text-[10px] font-semibold",
        colors[symbol] ?? "bg-muted",
      )}
    >
      {symbol.slice(0, 2)}
    </span>
  );
}

function LivePriceCell({ holding }: { holding: PortfolioHolding }) {
  const { t, locale } = useI18n();
  const element = useRef<HTMLSpanElement>(null);
  const previousPrice = useRef(holding.marketPrice);

  useEffect(() => {
    const previous = previousPrice.current;
    previousPrice.current = holding.marketPrice;
    if (
      previous === holding.marketPrice ||
      previous <= 0 ||
      holding.marketPrice <= 0
    ) {
      return;
    }
    const rising = holding.marketPrice > previous;
    element.current?.animate(
      [
        {
          backgroundColor: rising
            ? "rgba(52, 211, 153, 0.22)"
            : "rgba(251, 113, 133, 0.22)",
          color: rising ? "rgb(52, 211, 153)" : "rgb(251, 113, 133)",
          transform: "translateY(-1px) scale(1.035)",
        },
        {
          backgroundColor: "transparent",
          color: "inherit",
          transform: "translateY(0) scale(1)",
        },
      ],
      { duration: 700, easing: "ease-out" },
    );
  }, [holding.marketPrice]);

  return (
    <span
      ref={element}
      className="inline-block rounded px-1 py-0.5"
      title={t("Last quote: {time}", {
        time: new Date(holding.lastUpdated).toLocaleString(locale),
      })}
    >
      {holding.marketPrice > 0
        ? formatCurrency(holding.marketPrice, holding.currency)
        : t("Unavailable")}
    </span>
  );
}

export function HoldingsTable({
  holdings,
  compact = false,
}: {
  holdings: PortfolioHolding[];
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const liveHoldings = useLiveHoldings(holdings);
  const okxLiveStatus = useOkxLivePriceStatus();
  const { portfolioStatus, refreshedAt, stockStatus } =
    usePortfolioLivePriceStatus();
  const [query, setQuery] = useState("");
  const [broker, setBroker] = useState("all");
  const [assetType, setAssetType] = useState("all");
  const [sort, setSort] = useState<SortKey>("marketValue");
  const [descending, setDescending] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = compact ? 5 : 8;

  const filtered = useMemo(() => {
    const result = liveHoldings.filter((holding) => {
      const matchesQuery =
        `${holding.symbol} ${holding.name} ${holding.account}`
          .toLowerCase()
          .includes(query.toLowerCase());
      return (
        matchesQuery &&
        (broker === "all" || holding.broker === broker) &&
        (assetType === "all" || holding.assetType === assetType)
      );
    });
    return result.toSorted((a, b) => {
      const aValue =
        sort === "symbol"
          ? a.symbol
          : sort === "marketValue"
            ? a.marketValue
            : sort === "dailyChange"
              ? calculateDailyGainAmount(a.marketValue, a.dailyChange)
              : (a.unrealizedGain ?? -Infinity);
      const bValue =
        sort === "symbol"
          ? b.symbol
          : sort === "marketValue"
            ? b.marketValue
            : sort === "dailyChange"
              ? calculateDailyGainAmount(b.marketValue, b.dailyChange)
              : (b.unrealizedGain ?? -Infinity);
      const comparison =
        typeof aValue === "string" && typeof bValue === "string"
          ? aValue.localeCompare(bValue)
          : Number(aValue) - Number(bValue);
      return descending ? -comparison : comparison;
    });
  }, [assetType, broker, descending, liveHoldings, query, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  function changeSort(nextSort: SortKey) {
    if (sort === nextSort) setDescending((value) => !value);
    else {
      setSort(nextSort);
      setDescending(nextSort !== "symbol");
    }
  }

  function sortIcon(key: SortKey) {
    if (sort !== key) return <ArrowUpDown className="size-3" />;
    return descending ? (
      <ArrowDown className="size-3" />
    ) : (
      <ArrowUp className="size-3" />
    );
  }

  return (
    <div>
      {!compact && (
        <div className="grid gap-3 border-b border-border/70 p-4 md:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_170px_170px_auto]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder={t("Search holdings…")}
              aria-label={t("Search holdings")}
              className="pl-9"
            />
          </div>
          <Select
            value={broker}
            onValueChange={(value) => {
              setBroker(value);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label={t("Filter by broker")}>
              <SelectValue placeholder={t("All brokers")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("All brokers")}</SelectItem>
              <SelectItem value="Binance">Binance</SelectItem>
              <SelectItem value="OKX">OKX</SelectItem>
              <SelectItem value="Coinbase">Coinbase</SelectItem>
              <SelectItem value="Schwab">Schwab</SelectItem>
              <SelectItem value="Firstrade">Firstrade</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={assetType}
            onValueChange={(value) => {
              setAssetType(value);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label={t("Filter by asset type")}>
              <SelectValue placeholder={t("All asset types")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("All asset types")}</SelectItem>
              <SelectItem value="Crypto">{t("Crypto")}</SelectItem>
              <SelectItem value="Stock">{t("Stocks")}</SelectItem>
              <SelectItem value="ETF">{t("ETFs")}</SelectItem>
              <SelectItem value="Cash">{t("Cash")}</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex items-center justify-end gap-2 text-[10px] text-muted-foreground md:col-span-2 xl:col-span-1">
            <span
              className={cn(
                "size-1.5 rounded-full",
                portfolioStatus === "current"
                  ? "bg-emerald-400 animate-pulse"
                  : portfolioStatus === "refreshing"
                    ? "bg-amber-400 animate-pulse"
                    : "bg-rose-400",
              )}
            />
            {portfolioStatus === "refreshing"
              ? t("Updating prices…")
              : portfolioStatus === "current"
                ? t("Prices checked {time}", {
                    time: refreshedAt
                      ? new Date(refreshedAt).toLocaleTimeString(locale, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : t("now"),
                  })
                : t("Price refresh delayed")}
          </div>
        </div>
      )}
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">
              <Button
                variant="ghost"
                size="sm"
                className="-ml-3 h-8 px-2 text-xs"
                onClick={() => changeSort("symbol")}
              >
                {t("Asset")} {sortIcon("symbol")}
              </Button>
            </TableHead>
            <TableHead>{t("Broker")}</TableHead>
            <TableHead
              className={cn("text-right", compact && "hidden 2xl:table-cell")}
            >
              {t("Quantity")}
            </TableHead>
            <TableHead
              className={cn("text-right", compact && "hidden 2xl:table-cell")}
            >
              {t("Avg. cost")}
            </TableHead>
            <TableHead className="text-right">{t("Market price")}</TableHead>
            <TableHead className="text-right">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={() => changeSort("marketValue")}
              >
                {t("Position value")} {sortIcon("marketValue")}
              </Button>
            </TableHead>
            <TableHead className="text-right">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={() => changeSort("dailyChange")}
              >
                {t("Today")} {sortIcon("dailyChange")}
              </Button>
            </TableHead>
            <TableHead className="pr-4 text-right">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs"
                onClick={() => changeSort("gain")}
              >
                {t("Return")} {sortIcon("gain")}
              </Button>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pageRows.map((holding) => {
            const gainPercent =
              holding.averageCost && holding.averageCost > 0
                ? holding.marketPrice / holding.averageCost - 1
                : null;
            const dailyGain = calculateDailyGainAmount(
              holding.marketValue,
              holding.dailyChange,
            );
            return (
              <TableRow key={holding.id}>
                <TableCell className="pl-4">
                  <div className="flex items-center gap-3">
                    <AssetIcon symbol={holding.symbol} />
                    <div>
                      <p className="text-xs font-medium">{holding.symbol}</p>
                      <p className="max-w-36 truncate text-[11px] text-muted-foreground">
                        {holding.name}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className="border-border/80 text-[10px] font-normal text-muted-foreground"
                  >
                    {holding.broker}
                    {holding.assetType === "Crypto" &&
                    okxLiveStatus === "live" ? (
                      <span
                        className="ml-1 size-1.5 rounded-full bg-emerald-400"
                        title={t("Live crypto market price")}
                      />
                    ) : (holding.assetType === "Stock" ||
                        holding.assetType === "ETF") &&
                      stockStatus === "live" ? (
                      <span
                        className="ml-1 size-1.5 rounded-full bg-emerald-400"
                        title={t("Live stock market price")}
                      />
                    ) : null}
                  </Badge>
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-mono text-xs tabular-nums",
                    compact && "hidden 2xl:table-cell",
                  )}
                >
                  {formatQuantity(holding.quantity)}
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-mono text-xs tabular-nums",
                    compact && "hidden 2xl:table-cell",
                  )}
                >
                  {holding.averageCost === null
                    ? "—"
                    : formatCurrency(holding.averageCost, holding.currency)}
                </TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">
                  <LivePriceCell holding={holding} />
                </TableCell>
                <TableCell className="text-right font-mono text-xs font-medium tabular-nums">
                  {formatCurrency(holding.marketValue, holding.currency)}
                </TableCell>
                <TableCell
                  className={cn(
                    "text-right font-mono text-xs tabular-nums",
                    dailyGain >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400",
                  )}
                >
                  <p>
                    {dailyGain > 0 ? "+" : ""}
                    {formatCurrency(dailyGain, holding.currency)}
                  </p>
                  <p className="text-[10px] opacity-80">
                    {formatPercent(holding.dailyChange)}
                  </p>
                </TableCell>
                <TableCell
                  className={cn(
                    "pr-4 text-right font-mono text-xs tabular-nums",
                    (holding.unrealizedGain ?? 0) >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400",
                  )}
                >
                  <p>
                    {holding.unrealizedGain === null
                      ? "—"
                      : `${holding.unrealizedGain >= 0 ? "+" : ""}${formatCurrency(holding.unrealizedGain, holding.currency)}`}
                  </p>
                  <p className="text-[10px] opacity-80">
                    {gainPercent === null
                      ? t("No cost basis")
                      : formatPercent(gainPercent)}
                  </p>
                </TableCell>
              </TableRow>
            );
          })}
          {pageRows.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={8}
                className="h-32 text-center text-muted-foreground"
              >
                {t("No holdings match these filters.")}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {!compact && (
        <div className="flex items-center justify-between border-t border-border/70 px-4 py-3 text-xs text-muted-foreground">
          <span>{t("{count} holdings", { count: filtered.length })}</span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              disabled={page === 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              <ChevronLeft className="size-3.5" />
              <span className="sr-only">{t("Previous page")}</span>
            </Button>
            <span>
              {t("Page {page} of {totalPages}", { page, totalPages })}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              disabled={page === totalPages}
              onClick={() =>
                setPage((value) => Math.min(totalPages, value + 1))
              }
            >
              <ChevronRight className="size-3.5" />
              <span className="sr-only">{t("Next page")}</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
