"use client";

import { useActionState } from "react";
import { KeyRound, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updatePasswordAction } from "@/modules/auth/password-actions";
import { initialPasswordAuthActionState } from "@/modules/auth/password-auth-action-state";
import { useI18n } from "@/i18n/context";

export function PasswordSettingsCard({
  hasPassword,
}: {
  hasPassword: boolean;
}) {
  const [state, action, pending] = useActionState(
    updatePasswordAction,
    initialPasswordAuthActionState,
  );
  const { t } = useI18n();

  return (
    <Card className="mt-4 border-0 bg-card/75 shadow-none">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4" />
          {t(hasPassword ? "Change password" : "Add a password")}
        </CardTitle>
        <CardDescription>
          {t(
            hasPassword
              ? "Use your current password to choose a new one."
              : "Add password sign-in to an account originally created with Google or an email link.",
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-4">
          {hasPassword ? (
            <div className="grid gap-2">
              <Label htmlFor="current-password">{t("Current password")}</Label>
              <Input
                id="current-password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="new-password">{t("New password")}</Label>
              <Input
                id="new-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
                aria-invalid={Boolean(state.fieldErrors?.password)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-password-confirmation">
                {t("Confirm new password")}
              </Label>
              <Input
                id="new-password-confirmation"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
                aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
              />
            </div>
          </div>
          <p className="text-[11px] leading-5 text-muted-foreground">
            {t(
              "Use at least 12 characters. A password manager is recommended.",
            )}
          </p>
          {state.status === "error" ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-rose-700 dark:text-rose-300"
            >
              {t(state.message)}
            </p>
          ) : null}
          {state.status === "success" ? (
            <p role="status" className="text-xs text-primary">
              {t(state.message)}
            </p>
          ) : null}
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : null}
            {t(hasPassword ? "Change password" : "Add password")}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
