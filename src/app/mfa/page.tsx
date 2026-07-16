import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { auth } from "@/auth";
import { MfaChallengeForm } from "@/components/auth/mfa-challenge-form";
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
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";
import { isMfaRequiredForSession } from "@/modules/auth/services/current-user";
import { signOutCurrentUser } from "@/modules/auth/actions";
import { getTranslations } from "@/i18n/server";

export const metadata: Metadata = { title: "Verify your identity" };

export default async function MfaPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const [session, params] = await Promise.all([auth(), searchParams]);
  const { t } = await getTranslations();
  const callbackUrl = safeMfaCallback(params.callbackUrl);
  if (!session?.user?.id) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  const required = await isMfaRequiredForSession({
    userId: session.user.id,
    loginSessionId: session.loginSessionId,
  });
  if (!required) redirect(callbackUrl);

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
              <LockKeyhole className="size-5" />
            </span>
            <CardTitle className="text-2xl">
              {t("Two-factor verification")}
            </CardTitle>
            <CardDescription className="max-w-sm">
              {t(
                "Enter the code from your authenticator app to finish signing in as {email}.",
                { email: session.user.email ?? "" },
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MfaChallengeForm callbackUrl={callbackUrl} />
            <p className="mt-4 text-center text-[11px] leading-5 text-muted-foreground">
              {t(
                "Lost your authenticator? Enter one of your single-use recovery codes instead.",
              )}
            </p>
          </CardContent>
        </Card>
        <form action={signOutCurrentUser} className="text-center">
          <Button type="submit" variant="ghost" size="sm">
            {t("Use a different account")}
          </Button>
        </form>
      </div>
    </main>
  );
}
