"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Building2,
  CircleDollarSign,
  CloudUpload,
  LayoutDashboard,
  Link2,
  Settings,
  WalletCards,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/holdings", label: "Holdings", icon: WalletCards },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/accounts", label: "Accounts", icon: Building2 },
  { href: "/connections", label: "Connections", icon: Link2 },
  { href: "/imports", label: "Imports", icon: CloudUpload },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation" className="space-y-1">
      {navItems.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-primary/12 text-primary"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            <item.icon className="size-4" />
            {item.label}
            {item.href === "/connections" && (
              <span
                className="ms-auto size-1.5 rounded-full bg-primary"
                aria-label="2 connections active"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function PortfolioNavBadge() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/60 p-3">
      <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
        <CircleDollarSign className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-foreground">
          All portfolios
        </p>
        <p className="text-[11px] text-muted-foreground">3 accounts · USD</p>
      </div>
    </div>
  );
}
