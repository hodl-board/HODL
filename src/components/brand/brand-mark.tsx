import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function BrandMark({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-[0_0_24px_-7px_var(--primary)]">
        <ArrowUpRight className="size-5 stroke-[2.5]" />
      </span>
      {!compact && (
        <span className="text-base font-semibold tracking-[0.18em] text-foreground">
          HODL
        </span>
      )}
    </div>
  );
}
