"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmailSignInForm } from "@/components/auth/email-sign-in-form";
import { GoogleMark } from "@/components/auth/google-mark";
import { PasswordSignInForm } from "@/components/auth/password-sign-in-form";
import { signInToDemo, signInWithGoogle } from "@/modules/auth/actions";
import { useI18n } from "@/i18n/context";

export function SignInMethods({
  callbackUrl,
  emailConfigured,
  googleConfigured,
  demoEnabled,
}: {
  callbackUrl: string;
  emailConfigured: boolean;
  googleConfigured: boolean;
  demoEnabled: boolean;
}) {
  const [remember, setRemember] = useState(false);
  const { t } = useI18n();

  return (
    <div className="space-y-4">
      <Tabs defaultValue="password">
        <TabsList className="grid h-10 w-full grid-cols-2">
          <TabsTrigger value="password">{t("Password")}</TabsTrigger>
          <TabsTrigger value="email-link">{t("Email link")}</TabsTrigger>
        </TabsList>
        <TabsContent value="password" className="pt-3">
          <PasswordSignInForm callbackUrl={callbackUrl} remember={remember} />
        </TabsContent>
        <TabsContent value="email-link" className="pt-3">
          <EmailSignInForm
            callbackUrl={callbackUrl}
            disabled={!emailConfigured}
            remember={remember}
          />
        </TabsContent>
      </Tabs>

      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/70 bg-background/30 p-3">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
          className="mt-0.5 size-4 accent-primary"
        />
        <span className="grid gap-0.5">
          <span className="text-sm font-medium">
            {t("Keep me signed in for 30 days")}
          </span>
          <span className="text-xs leading-5 text-muted-foreground">
            {t(
              "Use only on a private device. Without this option, the session lasts 12 hours after your latest activity.",
            )}
          </span>
        </span>
      </label>

      <div className="relative py-1">
        <Separator />
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          {t("or continue with")}
        </span>
      </div>
      <form action={signInWithGoogle}>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <input type="hidden" name="remember" value={String(remember)} />
        <Button
          type="submit"
          variant="outline"
          className="h-11 w-full bg-background/50"
          disabled={!googleConfigured}
        >
          <GoogleMark className="size-4" />
          {t("Continue with Google")}
        </Button>
      </form>
      {demoEnabled ? (
        <form action={signInToDemo}>
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
          <input type="hidden" name="remember" value={String(remember)} />
          <Button type="submit" variant="secondary" className="h-11 w-full">
            {t("Explore the demo account")}
          </Button>
        </form>
      ) : null}
      <p className="text-center text-xs text-muted-foreground">
        {t("New to HODL?")}{" "}
        <Link
          href="/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("Create an account")}
        </Link>
      </p>
    </div>
  );
}
