"use client";

import Link from "next/link";
import { useActionState } from "react";
import { LoaderCircle, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerWithPassword } from "@/modules/auth/actions";
import { initialPasswordAuthActionState } from "@/modules/auth/password-auth-action-state";
import { useI18n } from "@/i18n/context";

export function PasswordRegistrationForm({
  callbackUrl,
}: {
  callbackUrl: string;
}) {
  const [state, action, pending] = useActionState(
    registerWithPassword,
    initialPasswordAuthActionState,
  );
  const { t } = useI18n();
  const completed = state.status === "success";

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <div className="grid gap-2">
        <Label htmlFor="register-name">{t("Name")}</Label>
        <Input
          id="register-name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          disabled={pending || completed}
          aria-invalid={Boolean(state.fieldErrors?.name)}
          className="h-11"
        />
        {state.fieldErrors?.name ? (
          <p className="text-xs text-destructive">
            {t(state.fieldErrors.name)}
          </p>
        ) : null}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="register-email">{t("Email address")}</Label>
        <Input
          id="register-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          disabled={pending || completed}
          aria-invalid={Boolean(state.fieldErrors?.email)}
          className="h-11"
          placeholder="you@example.com"
        />
        {state.fieldErrors?.email ? (
          <p className="text-xs text-destructive">
            {t(state.fieldErrors.email)}
          </p>
        ) : null}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="register-password">{t("Password")}</Label>
          <Input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            disabled={pending || completed}
            aria-invalid={Boolean(state.fieldErrors?.password)}
            className="h-11"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="confirm-password">{t("Confirm password")}</Label>
          <Input
            id="confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
            disabled={pending || completed}
            aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
            className="h-11"
          />
        </div>
      </div>
      {state.fieldErrors?.password || state.fieldErrors?.confirmPassword ? (
        <p className="text-xs text-destructive">
          {t(
            state.fieldErrors.password ??
              state.fieldErrors.confirmPassword ??
              "",
          )}
        </p>
      ) : (
        <p className="text-[11px] leading-5 text-muted-foreground">
          {t("Use at least 12 characters. A password manager is recommended.")}
        </p>
      )}
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/70 bg-background/30 p-3">
        <input
          name="remember"
          type="checkbox"
          className="mt-0.5 size-4 accent-primary"
        />
        <span className="grid gap-0.5">
          <span className="text-sm font-medium">
            {t("Keep me signed in for 30 days")}
          </span>
          <span className="text-xs leading-5 text-muted-foreground">
            {t(
              "This applies after you verify your email and finish signing in.",
            )}
          </span>
        </span>
      </label>
      <Button
        type="submit"
        className="h-11 w-full"
        disabled={pending || completed}
      >
        {pending ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : (
          <UserPlus className="size-4" />
        )}
        {pending ? t("Creating account...") : t("Create account")}
      </Button>
      {state.message ? (
        <p
          role={state.status === "error" ? "alert" : "status"}
          aria-live="polite"
          className={
            state.status === "error"
              ? "text-center text-xs text-rose-700 dark:text-rose-300"
              : "rounded-lg border border-primary/20 bg-primary/8 p-3 text-center text-xs leading-5 text-primary"
          }
        >
          {t(state.message)}
        </p>
      ) : null}
      <p className="text-center text-xs text-muted-foreground">
        {t("Already have an account?")}{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("Sign in")}
        </Link>
      </p>
    </form>
  );
}
