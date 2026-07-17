import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PasswordRegistrationForm } from "@/components/auth/password-registration-form";
import { BrandMark } from "@/components/brand/brand-mark";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getTranslations } from "@/i18n/server";
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";

export const metadata: Metadata = { title: "Create your HODL account" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const [session, params, { t }] = await Promise.all([
    auth(),
    searchParams,
    getTranslations(),
  ]);
  if (session?.user) redirect("/dashboard");
  const callbackUrl = safeMfaCallback(params.callbackUrl);

  return (
    <main className="flex min-h-screen items-center justify-center p-6 sm:p-10">
      <div className="fixed right-4 top-4 z-10 flex items-center gap-2 sm:right-6 sm:top-6">
        <ThemeSwitcher />
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-lg space-y-6">
        <BrandMark className="justify-center" />
        <Card className="border-0 bg-card/80 shadow-2xl shadow-black/15 ring-border/80">
          <CardHeader className="space-y-2 text-center">
            <CardTitle className="text-2xl">
              {t("Create your HODL account")}
            </CardTitle>
            <CardDescription>
              {t(
                "Set a password now, then verify your email with the one-time link we send you.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PasswordRegistrationForm callbackUrl={callbackUrl} />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
