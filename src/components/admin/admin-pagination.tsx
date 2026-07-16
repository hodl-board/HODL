"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/context";

interface AdminPaginationProps {
  basePath: string;
  page: number;
  totalPages: number;
  query: Record<string, string | undefined>;
}

function pageUrl(
  basePath: string,
  page: number,
  query: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return suffix ? `${basePath}?${suffix}` : basePath;
}

export function AdminPagination({
  basePath,
  page,
  totalPages,
  query,
}: AdminPaginationProps) {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-between border-t border-border/70 px-4 py-3">
      <p className="text-xs text-muted-foreground">
        {t("Page {page} of {totalPages}", {
          page: Math.min(page, totalPages),
          totalPages,
        })}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link href={pageUrl(basePath, page - 1, query)}>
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
            <Link href={pageUrl(basePath, page + 1, query)}>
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
