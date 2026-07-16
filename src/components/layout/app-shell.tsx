import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { BinanceOnlineSync } from "@/components/connections/binance-online-sync";
import { CoinbaseOnlineSync } from "@/components/connections/coinbase-online-sync";
import { OkxOnlineSync } from "@/components/connections/okx-online-sync";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { MarketPricesOnlineSync } from "@/components/market-prices/market-prices-online-sync";
import { OkxLivePriceProvider } from "@/components/market-prices/okx-live-price-provider";
import { Navigation, PortfolioNavBadge } from "@/components/layout/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { signOutCurrentUser } from "@/modules/auth/actions";
import { getTranslations } from "@/i18n/server";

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

export async function AppShell({
  children,
  user,
  loginSessionId,
  isAdmin,
  usdToBaseRate,
  cryptoSymbols,
  stockSymbols,
}: {
  children: React.ReactNode;
  user: ShellUser;
  loginSessionId: string;
  isAdmin: boolean;
  usdToBaseRate: number;
  cryptoSymbols: string[];
  stockSymbols: string[];
}) {
  const initials = getInitials(user);
  const { t } = await getTranslations();

  return (
    <OkxLivePriceProvider
      usdToBaseRate={usdToBaseRate}
      cryptoSymbols={cryptoSymbols}
      stockSymbols={stockSymbols}
    >
      <div className="min-h-screen bg-background">
        <BinanceOnlineSync userId={user.id} loginSessionId={loginSessionId} />
        <OkxOnlineSync userId={user.id} loginSessionId={loginSessionId} />
        <CoinbaseOnlineSync userId={user.id} loginSessionId={loginSessionId} />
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
                  alt={user.name || t("User profile")}
                />
              ) : null}
              <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">
                {user.name || t("HODL Investor")}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user.email || t("Google account")}
              </p>
            </div>
            <form action={signOutCurrentUser}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                className="size-8"
                title={t("Sign out")}
              >
                <LogOut className="size-3.5" />
                <span className="sr-only">{t("Sign out")}</span>
              </Button>
            </form>
          </div>
        </aside>

        <div className="lg:pl-64">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <MobileNavigation isAdmin={isAdmin} />
            <div className="ml-auto flex items-center gap-2">
              <ThemeSwitcher />
              <LanguageSwitcher className="w-11 px-2 [&_[data-slot=select-value]]:hidden sm:w-[116px] sm:[&_[data-slot=select-value]]:flex" />
              <Button
                asChild
                variant="outline"
                size="sm"
                className="border-border/70 bg-card/40 text-xs"
              >
                <Link href="/settings">
                  <Settings className="size-3.5" />
                  <span className="hidden sm:inline">{t("Settings")}</span>
                </Link>
              </Button>
              <Avatar className="size-8 lg:hidden">
                {user.image ? (
                  <AvatarImage
                    src={user.image}
                    alt={user.name || t("User profile")}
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
