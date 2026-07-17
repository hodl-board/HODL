import { LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { SignInMethods } from "@/components/auth/sign-in-methods";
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
import { isDemoAccountEnabled } from "@/modules/auth/services/demo-account";
import { isEmailSignInConfigured } from "@/modules/auth/services/email-sign-in-config";
import { isGoogleOAuthConfigured } from "@/modules/auth/services/google-oauth";
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";
import { getTranslations } from "@/i18n/server";

const errorMessages: Record<string, string> = {
  AccessDenied: "Google could not verify this email address.",
  OAuthAccountNotLinked:
    "This email is already linked to another sign-in method.",
  Configuration: "This sign-in method is not configured on this server yet.",
  EmailSignin: "The sign-in email could not be sent. Please try again.",
  Verification: "That email sign-in link is invalid or has expired.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const [session, params] = await Promise.all([auth(), searchParams]);
  if (session?.user) redirect("/dashboard");

  const googleConfigured = isGoogleOAuthConfigured();
  const emailConfigured = isEmailSignInConfigured();
  const demoEnabled = isDemoAccountEnabled();
  const callbackUrl = safeMfaCallback(params.callbackUrl);
  const { error } = params;
  const { t } = await getTranslations();
  const errorMessage = error
    ? t(errorMessages[error] ?? "Sign-in could not be completed.")
    : null;

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden border-r border-border bg-card/40 p-12 lg:flex lg:flex-col">
        <BrandMark />
        <div className="my-auto max-w-lg">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/8 px-3 py-1 text-xs text-primary">
            <Sparkles className="size-3" />
            {t("Your wealth, one clear view")}
          </span>
          <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.04em]">
            {t("Every investment.")}
            <br />
            <span className="text-primary">{t("Finally together.")}</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">
            {t(
              "Track Binance, OKX, Coinbase, Schwab, and Firstrade holdings without spreadsheets or fragmented dashboards.",
            )}
          </p>
        </div>
        <div className="flex gap-8 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            {t("Read-only access")}
          </span>
          <span className="flex items-center gap-2">
            <LockKeyhole className="size-4 text-primary" />
            {t("Encrypted credentials")}
          </span>
        </div>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-10">
        <Card className="w-full max-w-md border-0 bg-card/80 shadow-2xl shadow-black/15 ring-border/80">
          <CardHeader className="space-y-2">
            <div className="mb-6 lg:hidden">
              <BrandMark />
            </div>
            <div className="flex items-start justify-between gap-3">
              <CardTitle className="text-2xl">{t("Sign in to HODL")}</CardTitle>
              <div className="flex items-center gap-2">
                <ThemeSwitcher />
                <LanguageSwitcher />
              </div>
            </div>
            <CardDescription>
              {t(
                "Sign in with your password, a secure email link, or your verified Google account.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMessage && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive"
              >
                {errorMessage}
              </p>
            )}
            <SignInMethods
              callbackUrl={callbackUrl}
              emailConfigured={emailConfigured}
              googleConfigured={googleConfigured}
              demoEnabled={demoEnabled}
            />
            <p className="text-center text-[11px] leading-5 text-muted-foreground">
              {t(
                "Email links are single-use. Passwords are protected with a memory-hard hash. Google never grants HODL access to Gmail or Drive.",
              )}
            </p>
            {!emailConfigured && (
              <p className="rounded-lg border border-amber-400/20 bg-amber-400/8 p-3 text-center text-[11px] leading-5 text-amber-800 dark:text-amber-200">
                {t(
                  "Email sign-in setup is required before email registration can begin.",
                )}
              </p>
            )}
            {!googleConfigured && (
              <p className="rounded-lg border border-amber-400/20 bg-amber-400/8 p-3 text-center text-[11px] leading-5 text-amber-800 dark:text-amber-200">
                {t(
                  "Google OAuth setup is required before registration can begin.",
                )}
              </p>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
