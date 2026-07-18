import Image from "next/image";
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
      <Image
        src="/hodl-logo-black-v2.png"
        alt={compact ? "HODL" : ""}
        width={512}
        height={512}
        loading="eager"
        className="size-9 shrink-0 rounded-xl border border-white/10 object-cover shadow-sm"
      />
      {!compact && (
        <span className="text-base font-semibold tracking-[0.18em] text-foreground">
          HODL
        </span>
      )}
    </div>
  );
}
