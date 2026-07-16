import Link from "next/link";
import { Bell, Check, ChevronDown, LogOut, Search } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { BinanceOnlineSync } from "@/components/connections/binance-online-sync";
import { OkxOnlineSync } from "@/components/connections/okx-online-sync";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { MarketPricesOnlineSync } from "@/components/market-prices/market-prices-online-sync";
import { OkxLivePriceProvider } from "@/components/market-prices/okx-live-price-provider";
import { Navigation, PortfolioNavBadge } from "@/components/layout/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { signOutCurrentUser } from "@/modules/auth/actions";
import type { SupportedCurrency } from "@/modules/portfolio/types";

interface ShellUser {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

function getInitials(user: ShellUser) {
  const source = user.name?.trim() || user.email?.split("@")[0] || "HODL";
  const words = source.split(/\s+/).filter(Boolean);

  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

export function AppShell({
  children,
  user,
  loginSessionId,
  isAdmin,
  baseCurrency,
  exchangeRateAsOf,
  usdToBaseRate,
  cryptoSymbols,
}: {
  children: React.ReactNode;
  user: ShellUser;
  loginSessionId: string;
  isAdmin: boolean;
  baseCurrency: SupportedCurrency;
  exchangeRateAsOf: string;
  usdToBaseRate: number;
  cryptoSymbols: string[];
}) {
  const initials = getInitials(user);

  return (
    <OkxLivePriceProvider
      usdToBaseRate={usdToBaseRate}
      cryptoSymbols={cryptoSymbols}
    >
      <div className="min-h-screen bg-background">
        <BinanceOnlineSync userId={user.id} loginSessionId={loginSessionId} />
        <OkxOnlineSync userId={user.id} loginSessionId={loginSessionId} />
        <MarketPricesOnlineSync
          userId={user.id}
          loginSessionId={loginSessionId}
        />
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-border/70 bg-sidebar/80 px-4 py-5 backdrop-blur-xl lg:flex lg:flex-col">
          <BrandMark className="px-2" />
          <div className="mt-8">
            <PortfolioNavBadge />
          </div>
          <div className="mt-6 flex-1">
            <Navigation isAdmin={isAdmin} />
          </div>
          <Separator className="mb-4" />
          <div className="flex items-center gap-3 px-2">
            <Avatar className="size-9">
              {user.image ? (
                <AvatarImage
                  src={user.image}
                  alt={user.name || "User profile"}
                />
              ) : null}
              <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">
                {user.name || "HODL Investor"}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user.email || "Google account"}
              </p>
            </div>
            <form action={signOutCurrentUser}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                className="size-8"
                title="Sign out"
              >
                <LogOut className="size-3.5" />
                <span className="sr-only">Sign out</span>
              </Button>
            </form>
          </div>
        </aside>

        <div className="lg:pl-64">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <MobileNavigation isAdmin={isAdmin} />
            <div className="relative hidden max-w-sm flex-1 md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search portfolio"
                placeholder="Search assets, accounts…"
                className="h-9 border-border/70 bg-card/40 pl-9"
              />
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="hidden border-border/70 bg-card/40 text-xs sm:flex"
              >
                <Link
                  href="/settings"
                  title={`Reference rates as of ${exchangeRateAsOf}`}
                >
                  {baseCurrency} <ChevronDown className="size-3" />
                </Link>
              </Button>
              <span
                role="status"
                title="All notifications read"
                className="relative inline-flex size-9 items-center justify-center rounded-md text-muted-foreground"
              >
                <Bell className="size-4" />
                <span className="absolute bottom-1.5 right-1.5 grid size-3 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-background">
                  <Check className="size-2" strokeWidth={3} />
                </span>
                <span className="sr-only">All notifications read</span>
              </span>
              <Avatar className="size-8 lg:hidden">
                {user.image ? (
                  <AvatarImage
                    src={user.image}
                    alt={user.name || "User profile"}
                  />
                ) : null}
                <AvatarFallback className="bg-primary/12 text-[11px] text-primary">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </div>
          </header>
          <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </OkxLivePriceProvider>
  );
}
