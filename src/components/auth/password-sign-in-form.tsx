"use client";

import { useActionState } from "react";
import { LoaderCircle, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInWithPassword } from "@/modules/auth/actions";
import { initialPasswordAuthActionState } from "@/modules/auth/password-auth-action-state";
import { useI18n } from "@/i18n/context";

export function PasswordSignInForm({
  callbackUrl,
  remember,
}: {
  callbackUrl: string;
  remember: boolean;
}) {
  const [state, action, pending] = useActionState(
    signInWithPassword,
    initialPasswordAuthActionState,
  );
  const { t } = useI18n();

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <input type="hidden" name="remember" value={String(remember)} />
      <div className="grid gap-2">
        <Label htmlFor="password-email">{t("Email address")}</Label>
        <Input
          id="password-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          disabled={pending}
          aria-invalid={state.status === "error"}
          className="h-11"
          placeholder="you@example.com"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">{t("Password")}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          disabled={pending}
          aria-invalid={state.status === "error"}
          className="h-11"
        />
      </div>
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : (
          <LogIn className="size-4" />
        )}
        {pending ? t("Signing in...") : t("Sign in with password")}
      </Button>
      {state.message ? (
        <p
          role="alert"
          aria-live="polite"
          className="text-center text-xs text-rose-700 dark:text-rose-300"
        >
          {t(state.message)}
        </p>
      ) : null}
    </form>
  );
}
