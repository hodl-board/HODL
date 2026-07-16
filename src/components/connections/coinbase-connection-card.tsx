"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  Check,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from "lucide-react";
import { SensitiveActionMfaField } from "@/components/auth/sensitive-action-mfa-field";
import { DisconnectDataOption } from "@/components/connections/disconnect-data-option";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/i18n/context";
import { initialSensitiveActionState } from "@/modules/auth/sensitive-action-state";
import {
  connectCoinbase,
  disconnectCoinbase,
  syncCoinbase,
} from "@/modules/broker-connections/coinbase-actions";
import { initialCoinbaseActionState } from "@/modules/broker-connections/connection-action-state";

interface CoinbaseConnectionView {
  id: string;
  status: "CONNECTED" | "DISCONNECTED" | "ERROR" | "PENDING";
  connected: boolean;
  credentialsSaved: boolean;
  lastSync: string;
  lastError: string | null;
  readOnly: boolean;
}

function SubmitButton({
  children,
  pendingLabel,
}: {
  children: React.ReactNode;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending && <RefreshCw className="size-3.5 animate-spin" />}
      {pending ? pendingLabel : children}
    </Button>
  );
}

export function CoinbaseConnectionCard({
  connection,
  mfaRequired,
}: {
  connection: CoinbaseConnectionView | null;
  mfaRequired: boolean;
}) {
  const { t } = useI18n();
  const [connectState, connectAction] = useActionState(
    connectCoinbase,
    initialCoinbaseActionState,
  );
  const [syncState, syncAction] = useActionState(
    syncCoinbase,
    initialCoinbaseActionState,
  );
  const [disconnectState, disconnectAction, disconnectPending] = useActionState(
    disconnectCoinbase,
    initialSensitiveActionState,
  );
  const state =
    syncState.status !== "idle"
      ? syncState
      : connectState.status !== "idle"
        ? connectState
        : null;
  const connected = connection?.connected ?? false;
  const credentialsSaved = connection?.credentialsSaved ?? false;

  return (
    <Card className="max-w-2xl border-0 bg-card/75 shadow-none">
      <CardHeader className="grid-cols-[auto_1fr_auto] items-center gap-x-3">
        <span className="row-span-2 grid size-11 place-items-center rounded-xl bg-[#0052ff] text-lg font-semibold text-white">
          C
        </span>
        <CardTitle className="col-start-2">Coinbase</CardTitle>
        <CardDescription className="col-start-2">
          {t("Balances, trades, deposits, withdrawals, and rewards")}
        </CardDescription>
        <Badge
          variant="outline"
          className={
            connected
              ? "col-start-3 row-span-2 row-start-1 border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-700 dark:text-emerald-300"
              : connection?.status === "ERROR"
                ? "col-start-3 row-span-2 row-start-1 border-rose-400/20 bg-rose-400/10 text-[10px] text-rose-700 dark:text-rose-300"
                : "col-start-3 row-span-2 row-start-1 border-border text-[10px] text-muted-foreground"
          }
        >
          {connected && <Check className="size-3" />}
          {connected
            ? t("Connected")
            : connection?.status === "ERROR"
              ? t("Needs attention")
              : credentialsSaved
                ? t("Saved")
                : t("Not connected")}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {credentialsSaved && connection ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs">
              <p className="text-muted-foreground">{t("API credentials")}</p>
              <p className="mt-1 flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                <KeyRound className="size-3" /> {t("Encrypted and saved")}
              </p>
            </div>
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs">
              <p className="text-muted-foreground">{t("Permissions")}</p>
              <p
                className={`mt-1 flex items-center gap-1 font-medium ${connection.readOnly ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}
              >
                <ShieldCheck className="size-3" />
                {connection.readOnly
                  ? t("Read only")
                  : t("Pending verification")}
              </p>
            </div>
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs sm:col-span-2">
              <p className="text-muted-foreground">
                {t("Last synchronization")}
              </p>
              <p className="mt-1 font-medium">{connection.lastSync}</p>
            </div>
          </div>
        ) : (
          <form
            action={connectAction}
            autoComplete="off"
            data-1p-ignore
            data-bwignore="true"
            data-lpignore="true"
            data-form-type="other"
            className="space-y-4"
          >
            <div className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="coinbase-credential-a">{t("Key name")}</Label>
                <Input
                  id="coinbase-credential-a"
                  name="coinbaseCredentialA"
                  type="text"
                  autoComplete="one-time-code"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-bwignore="true"
                  data-lpignore="true"
                  required
                  className="font-mono"
                  placeholder="organizations/…/apiKeys/…"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="coinbase-credential-b">{t("API secret")}</Label>
                <textarea
                  id="coinbase-credential-b"
                  name="coinbaseCredentialB"
                  autoComplete="one-time-code"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-bwignore="true"
                  data-lpignore="true"
                  required
                  rows={4}
                  className="min-h-24 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 font-mono text-sm outline-none ring-offset-background [-webkit-text-security:disc] placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder={t(
                    "Paste the Ed25519 Base64 secret or ECDSA private key",
                  )}
                />
              </div>
            </div>
            <div className="space-y-2 rounded-lg border border-border/70 bg-background/35 p-3 text-[11px] text-muted-foreground">
              <p className="flex items-center gap-2 text-foreground">
                <KeyRound className="size-3.5 text-primary" />
                {t("Required Coinbase settings")}
              </p>
              <p>{t("Choose View only. Disable Trade and Transfer.")}</p>
              <p>
                {t(
                  "Ed25519 is recommended. Add your server IP allowlist when possible.",
                )}
              </p>
              <a
                href="https://www.coinbase.com/settings/api"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                {t("Open Coinbase API settings")}{" "}
                <ExternalLink className="size-3" />
              </a>
            </div>
            <SubmitButton pendingLabel={t("Validating and syncing…")}>
              {t("Connect and sync Coinbase")}
            </SubmitButton>
          </form>
        )}

        {(state?.message || connection?.lastError) && (
          <p
            role="status"
            className={`rounded-lg border p-3 text-xs ${state?.status === "success" ? "border-emerald-400/20 bg-emerald-400/8 text-emerald-700 dark:text-emerald-300" : "border-rose-400/20 bg-rose-400/8 text-rose-700 dark:text-rose-300"}`}
          >
            {t(state?.message || connection?.lastError || "")}
          </p>
        )}
      </CardContent>

      {credentialsSaved && connection && (
        <CardFooter className="gap-2 border-border/70 bg-background/25">
          <form action={syncAction} className="flex-1">
            <input type="hidden" name="connectionId" value={connection.id} />
            <SubmitButton pendingLabel={t("Synchronizing…")}>
              <RefreshCw className="size-3.5" />
              {connected ? t("Sync now") : t("Retry validation and sync")}
            </SubmitButton>
          </form>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="icon">
                <Unplug className="size-3.5" />
                <span className="sr-only">{t("Disconnect Coinbase")}</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("Disconnect Coinbase?")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {t(
                    "The encrypted API credentials will be deleted immediately. Choose whether to retain or permanently delete synchronized portfolio data.",
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <form action={disconnectAction} className="space-y-4">
                <SensitiveActionMfaField
                  id="coinbase-disconnect-mfa"
                  required={mfaRequired}
                  state={disconnectState}
                />
                <DisconnectDataOption id="coinbase-disconnect-delete-data" />
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("Keep connected")}</AlertDialogCancel>
                  <input
                    type="hidden"
                    name="connectionId"
                    value={connection.id}
                  />
                  <AlertDialogAction type="submit" disabled={disconnectPending}>
                    {disconnectPending ? t("Verifying…") : t("Disconnect")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </form>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
      )}
    </Card>
  );
}
