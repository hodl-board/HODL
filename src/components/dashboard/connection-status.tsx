"use client";

import { Check, Clock3, FileUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { BrokerConnectionSummary } from "@/modules/portfolio/types";
import { useI18n } from "@/i18n/context";

export function ConnectionStatus({
  connections,
}: {
  connections: BrokerConnectionSummary[];
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      {connections.length === 0 && (
        <p className="py-8 text-center text-xs text-muted-foreground">
          {t("No broker is connected yet.")}
        </p>
      )}
      {connections.map((connection) => (
        <div
          key={connection.broker}
          className="flex items-center gap-3 rounded-lg border border-border/70 bg-background/35 p-3"
        >
          <span className="grid size-8 place-items-center rounded-lg bg-muted text-xs font-semibold">
            {connection.broker.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium">{connection.broker}</p>
            <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Clock3 className="size-2.5" />
              {t(connection.lastSync)}
            </p>
          </div>
          <Badge
            variant="outline"
            className={
              connection.connected
                ? "border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-700 dark:text-emerald-300"
                : "border-amber-400/20 bg-amber-400/10 text-[10px] text-amber-800 dark:text-amber-300"
            }
          >
            {connection.connected ? (
              <Check className="size-2.5" />
            ) : (
              <FileUp className="size-2.5" />
            )}
            {t(connection.status)}
          </Badge>
        </div>
      ))}
    </div>
  );
}
