"use client";

import { useI18n } from "@/i18n/context";

export function DisconnectDataOption({ id }: { id: string }) {
  const { t } = useI18n();
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/70 bg-background/35 p-3 text-left"
    >
      <input
        id={id}
        name="deleteData"
        type="checkbox"
        className="mt-0.5 size-4 accent-destructive"
      />
      <span>
        <span className="block text-xs font-medium text-foreground">
          {t("Delete synchronized portfolio data")}
        </span>
        <span className="mt-1 block text-[11px] leading-5 text-muted-foreground">
          {t(
            "Permanently delete this connection's accounts, holdings, transactions, and portfolio history.",
          )}
        </span>
      </span>
    </label>
  );
}
