"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { setLocale } from "@/i18n/actions";
import { localeLabels, type Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/context";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Select
      value={locale}
      disabled={pending}
      onValueChange={(value) => {
        startTransition(async () => {
          await setLocale(value as Locale);
          router.refresh();
        });
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={t("Language")}
        className={cn("w-[116px] bg-background/50", className)}
      >
        <Languages className="size-3.5" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="en">{localeLabels.en}</SelectItem>
        <SelectItem value="zh-CN">{localeLabels["zh-CN"]}</SelectItem>
      </SelectContent>
    </Select>
  );
}
