"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/context";

interface TransactionPaginationProps {
  page: number;
  totalPages: number;
  total: number;
  query: {
    q: string;
    broker: string;
    type: string;
  };
}

function pageUrl(
  page: number,
  query: TransactionPaginationProps["query"],
): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.broker !== "all") params.set("broker", query.broker);
  if (query.type !== "all") params.set("type", query.type);
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return suffix ? `/transactions?${suffix}` : "/transactions";
}

export function TransactionPagination({
  page,
  totalPages,
  total,
  query,
}: TransactionPaginationProps) {
  const { t, locale } = useI18n();
  return (
    <div className="flex flex-col gap-3 border-t border-border/70 px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
      <p>
        {t("{count} transactions · Page {page} of {totalPages}", {
          count: total.toLocaleString(locale),
          page,
          totalPages,
        })}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link href={pageUrl(page - 1, query)}>
              <ChevronLeft className="size-3.5" /> {t("Previous")}
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <ChevronLeft className="size-3.5" /> {t("Previous")}
          </Button>
        )}
        {page < totalPages ? (
          <Button asChild variant="outline" size="sm">
            <Link href={pageUrl(page + 1, query)}>
              {t("Next")} <ChevronRight className="size-3.5" />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            {t("Next")} <ChevronRight className="size-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
}
