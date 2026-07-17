"use client";

import { useActionState } from "react";
import { LoaderCircle, Mail, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestEmailSignInLink } from "@/modules/auth/actions";
import { initialEmailSignInActionState } from "@/modules/auth/email-sign-in-action-state";
import { useI18n } from "@/i18n/context";

export function EmailSignInForm({
  callbackUrl,
  disabled,
  remember,
}: {
  callbackUrl: string;
  disabled: boolean;
  remember: boolean;
}) {
  const [state, action, pending] = useActionState(
    requestEmailSignInLink,
    initialEmailSignInActionState,
  );
  const { t } = useI18n();

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <input type="hidden" name="remember" value={String(remember)} />
      <div className="grid gap-2">
        <Label htmlFor="email">{t("Email address")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          disabled={disabled || pending}
          aria-invalid={state.status === "error"}
          className="h-11"
          placeholder="you@example.com"
        />
      </div>
      <Button
        type="submit"
        className="h-11 w-full"
        disabled={disabled || pending}
      >
        {pending ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : state.status === "success" ? (
          <MailCheck className="size-4" />
        ) : (
          <Mail className="size-4" />
        )}
        {pending ? t("Sending secure link...") : t("Email me a sign-in link")}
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
    </form>
  );
}
