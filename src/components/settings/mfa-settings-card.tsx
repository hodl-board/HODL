"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import {
  confirmMfaEnrollmentAction,
  disableMfaAction,
  startMfaEnrollmentAction,
} from "@/modules/auth/mfa-actions";
import {
  initialMfaSetupActionState,
  initialMfaVerificationActionState,
  type MfaSetupActionState,
} from "@/modules/auth/mfa-action-state";
import { useI18n } from "@/i18n/context";

function CopyButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const { t } = useI18n();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copied ? t("Copied") : t(label)}
    </Button>
  );
}

function RecoveryCodes({ state }: { state: MfaSetupActionState }) {
  const codes = state.recoveryCodes ?? [];
  const { t } = useI18n();
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4 dark:border-emerald-400/20 dark:bg-emerald-400/6">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 size-5 text-emerald-700 dark:text-emerald-300" />
        <div>
          <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
            {t("MFA enabled")}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {t(
              "Save these single-use recovery codes somewhere secure. They cannot be displayed again.",
            )}
          </p>
        </div>
      </div>
      <div className="grid gap-2 rounded-lg bg-background/65 p-3 sm:grid-cols-2">
        {codes.map((code) => (
          <code key={code} className="font-mono text-xs tracking-wide">
            {code}
          </code>
        ))}
      </div>
      <CopyButton value={codes.join("\n")} label="Copy all recovery codes" />
    </div>
  );
}

function EnrollmentConfirmation({
  setup,
  restartAction,
}: {
  setup: MfaSetupActionState;
  restartAction: (formData: FormData) => void;
}) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(
    confirmMfaEnrollmentAction,
    setup,
  );
  if (state.status === "enabled") return <RecoveryCodes state={state} />;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 rounded-xl border border-border/70 bg-background/35 p-4 sm:grid-cols-[280px_1fr]">
        {state.qrCodeDataUrl ? (
          <div className="overflow-hidden rounded-xl bg-white p-2">
            <Image
              src={state.qrCodeDataUrl}
              alt={t("HODL MFA setup QR code")}
              width={280}
              height={280}
              unoptimized
              className="size-full"
            />
          </div>
        ) : null}
        <div className="space-y-5">
          <div>
            <p className="text-sm font-medium">{t("1. Scan the QR code")}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {t(
                "Use any TOTP authenticator, including Google Authenticator, Microsoft Authenticator, 1Password, or Bitwarden.",
              )}
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">
              {t("Or import the setup key")}
            </p>
            <div className="flex gap-2">
              <Input
                value={state.manualKey ?? ""}
                readOnly
                aria-label={t("MFA setup key")}
                className="font-mono text-xs tracking-wider"
              />
              {state.manualKey ? <CopyButton value={state.manualKey} /> : null}
            </div>
            {state.setupUri ? (
              <a
                href={state.setupUri}
                className="inline-flex text-xs text-primary hover:underline"
              >
                {t("Open in an authenticator app")}
              </a>
            ) : null}
          </div>
        </div>
      </div>

      <form action={action} className="max-w-sm space-y-3">
        <div className="grid gap-2">
          <Label htmlFor="mfa-confirm-code">
            {t("2. Verify the 6-digit code")}
          </Label>
          <Input
            id="mfa-confirm-code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            className="font-mono text-lg tracking-[0.35em]"
            placeholder="000000"
          />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="size-4 animate-spin" /> : null}
          {t("Verify and enable MFA")}
        </Button>
      </form>
      {state.status === "error" ? (
        <div className="flex items-center gap-3">
          <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
            {t(state.message)}
          </p>
          <form action={restartAction}>
            <Button type="submit" variant="ghost" size="sm">
              {t("Generate a new setup")}
            </Button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export function MfaSettingsCard({
  enabled,
  enabledAt,
  unusedRecoveryCodes,
}: {
  enabled: boolean;
  enabledAt: string | null;
  unusedRecoveryCodes: number;
}) {
  const { t } = useI18n();
  const [startState, startAction, startPending] = useActionState(
    startMfaEnrollmentAction,
    initialMfaSetupActionState,
  );
  const [disableState, disableAction, disablePending] = useActionState(
    disableMfaAction,
    initialMfaVerificationActionState,
  );

  return (
    <Card className="mt-4 border-0 bg-card/75 shadow-none">
      <CardHeader className="grid-cols-[1fr_auto] items-start">
        <div>
          <CardTitle>{t("Authenticator MFA")}</CardTitle>
          <CardDescription className="mt-1">
            {t(
              "Require a time-based code after password, email-link, or Google sign-in.",
            )}
          </CardDescription>
        </div>
        <Badge
          variant="outline"
          className={
            enabled
              ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300"
              : "text-muted-foreground"
          }
        >
          {enabled ? (
            <Check className="size-3" />
          ) : (
            <KeyRound className="size-3" />
          )}
          {enabled ? t("Enabled") : t("Not enabled")}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-5">
        {enabled ? (
          <>
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-background/40 p-3">
                <p className="text-muted-foreground">{t("Enabled")}</p>
                <p className="mt-1 font-medium">{enabledAt ?? t("Active")}</p>
              </div>
              <div className="rounded-lg bg-background/40 p-3">
                <p className="text-muted-foreground">
                  {t("Recovery codes remaining")}
                </p>
                <p className="mt-1 font-medium">{unusedRecoveryCodes}</p>
              </div>
            </div>
            <form action={disableAction} className="max-w-sm space-y-3">
              <div className="grid gap-2">
                <Label htmlFor="mfa-disable-code">
                  {t("Current MFA or recovery code")}
                </Label>
                <Input
                  id="mfa-disable-code"
                  name="code"
                  autoComplete="one-time-code"
                  required
                  maxLength={40}
                  className="font-mono"
                  placeholder={t("Code required to disable MFA")}
                />
              </div>
              <Button type="submit" variant="outline" disabled={disablePending}>
                {disablePending ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : null}
                {t("Disable MFA")}
              </Button>
            </form>
            {disableState.message ? (
              <p
                role="status"
                className={
                  disableState.status === "success"
                    ? "text-xs text-emerald-700 dark:text-emerald-300"
                    : "text-xs text-rose-700 dark:text-rose-300"
                }
              >
                {t(disableState.message)}
              </p>
            ) : null}
          </>
        ) : startState.status === "ready" ? (
          <EnrollmentConfirmation
            setup={startState}
            restartAction={startAction}
          />
        ) : (
          <div className="space-y-4">
            <p className="max-w-xl text-sm leading-6 text-muted-foreground">
              {t(
                "Scan a QR code or manually import a setup key. HODL will require a fresh 6-digit code after every new login session.",
              )}
            </p>
            <form action={startAction}>
              <Button type="submit" disabled={startPending}>
                {startPending ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <ShieldCheck className="size-4" />
                )}
                {t("Set up MFA")}
              </Button>
            </form>
            {startState.status === "error" ? (
              <p
                role="alert"
                className="text-xs text-rose-700 dark:text-rose-300"
              >
                {t(startState.message)}
              </p>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
