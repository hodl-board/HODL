"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/context";

const adminTabs = [
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/api-logs", label: "API logs", icon: Activity },
];

export function AdminTabs() {
  const pathname = usePathname();
  const { t } = useI18n();
  return (
    <nav aria-label={t("Admin sections")} className="flex gap-1">
      {adminTabs.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors",
              active
                ? "bg-primary/12 text-primary"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <tab.icon className="size-3.5" />
            {t(tab.label)}
          </Link>
        );
      })}
    </nav>
  );
}
