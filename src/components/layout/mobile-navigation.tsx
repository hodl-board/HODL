"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Navigation, PortfolioNavBadge } from "@/components/layout/navigation";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useI18n } from "@/i18n/context";

export function MobileNavigation({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={() => setOpen(true)}
      >
        <Menu className="size-5" />
        <span className="sr-only">{t("Open navigation")}</span>
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="w-72 border-border bg-sidebar p-5"
        >
          <SheetHeader className="p-0 text-left">
            <SheetTitle>
              <BrandMark />
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("HODL navigation")}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-8">
            <PortfolioNavBadge />
          </div>
          <div className="mt-6">
            <Navigation isAdmin={isAdmin} onNavigate={() => setOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
