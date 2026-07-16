import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Check your email" };

export default async function VerifyEmailPage() {
  const { t } = await getTranslations();
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="fixed right-4 top-4 z-10 sm:right-6 sm:top-6">
        <ThemeSwitcher />
      </div>
      <div className="w-full max-w-md space-y-6">
        <BrandMark className="justify-center" />
        <Card className="border-0 bg-card/80 shadow-2xl shadow-black/15 ring-border/80">
          <CardHeader className="items-center text-center">
            <span className="mb-3 grid size-11 place-items-center rounded-xl bg-primary/12 text-primary">
              <MailCheck className="size-5" />
            </span>
            <CardTitle className="text-2xl">{t("Check your email")}</CardTitle>
            <CardDescription className="max-w-sm">
              {t(
                "We sent a one-time HODL sign-in link. It expires in 15 minutes.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-center">
            <p className="text-xs leading-5 text-muted-foreground">
              {t(
                "If you do not see it, check spam or wait a minute before requesting another.",
              )}
            </p>
            <Button asChild variant="outline" className="h-10 w-full">
              <Link href="/login">{t("Back to sign in")}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
