import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  change,
  helper,
  icon: Icon,
  featured = false,
}: {
  label: string;
  value: string;
  change?: string;
  helper?: string;
  icon: LucideIcon;
  featured?: boolean;
}) {
  const positive = !change?.startsWith("-");
  return (
    <Card
      className={cn(
        "relative min-h-36 border-0 bg-card/75 shadow-none",
        featured && "bg-primary text-primary-foreground ring-primary/30",
      )}
    >
      <CardContent className="flex h-full flex-col justify-between">
        <div className="flex items-center justify-between">
          <p
            className={cn(
              "text-xs font-medium text-muted-foreground",
              featured && "text-primary-foreground/70",
            )}
          >
            {label}
          </p>
          <span
            className={cn(
              "grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground",
              featured && "bg-primary-foreground/12 text-primary-foreground",
            )}
          >
            <Icon className="size-4" />
          </span>
        </div>
        <div className="mt-6">
          <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums xl:text-[1.7rem]">
            {value}
          </p>
          <div
            className={cn(
              "mt-2 flex items-center gap-1 text-[11px] text-muted-foreground",
              featured && "text-primary-foreground/75",
            )}
          >
            {change && (
              <span
                className={cn(
                  "inline-flex items-center font-medium",
                  !featured &&
                    (positive
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"),
                )}
              >
                {positive ? (
                  <ArrowUpRight className="size-3" />
                ) : (
                  <ArrowDownRight className="size-3" />
                )}
                {change}
              </span>
            )}
            {helper && <span>{helper}</span>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
