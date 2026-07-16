"use client";

import { useActionState } from "react";
import { LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { verifyMfaChallengeAction } from "@/modules/auth/mfa-actions";
import { initialMfaVerificationActionState } from "@/modules/auth/mfa-action-state";
import { useI18n } from "@/i18n/context";

export function MfaChallengeForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action, pending] = useActionState(
    verifyMfaChallengeAction,
    initialMfaVerificationActionState,
  );
  const { t } = useI18n();
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <div className="grid gap-2">
        <Label htmlFor="mfa-code">{t("Authenticator or recovery code")}</Label>
        <Input
          id="mfa-code"
          name="code"
          type="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoFocus
          minLength={6}
          maxLength={40}
          required
          className="h-12 font-mono text-lg tracking-[0.25em]"
          placeholder="000000"
        />
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/70 bg-background/30 p-3">
        <input
          name="trustDevice"
          type="checkbox"
          className="mt-0.5 size-4 accent-primary"
        />
        <span className="grid gap-0.5">
          <span className="text-sm font-medium">{t("Trust this device")}</span>
          <span className="text-xs leading-5 text-muted-foreground">
            {t(
              "Skip MFA at sign-in on this device for 30 days. Do not use this on a shared device.",
            )}
          </span>
        </span>
      </label>
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : (
          <ShieldCheck className="size-4" />
        )}
        {pending ? t("Verifying...") : t("Verify and continue")}
      </Button>
      {state.message ? (
        <p
          role="alert"
          className="text-center text-xs text-rose-700 dark:text-rose-300"
        >
          {t(state.message)}
        </p>
      ) : null}
    </form>
  );
}
