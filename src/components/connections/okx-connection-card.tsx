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
import { SensitiveActionMfaField } from "@/components/auth/sensitive-action-mfa-field";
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
import { initialOkxActionState } from "@/modules/broker-connections/connection-action-state";
import { initialSensitiveActionState } from "@/modules/auth/sensitive-action-state";
import {
  connectOkx,
  disconnectOkx,
  syncOkx,
} from "@/modules/broker-connections/okx-actions";

interface OkxConnectionView {
  id: string;
  status: "CONNECTED" | "DISCONNECTED" | "ERROR" | "PENDING";
  connected: boolean;
  credentialsSaved: boolean;
  lastSync: string;
  lastError: string | null;
  readOnly: boolean;
  ipRestricted: boolean;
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

export function OkxConnectionCard({
  connection,
  mfaRequired,
}: {
  connection: OkxConnectionView | null;
  mfaRequired: boolean;
}) {
  const [connectState, connectAction] = useActionState(
    connectOkx,
    initialOkxActionState,
  );
  const [syncState, syncAction] = useActionState(
    syncOkx,
    initialOkxActionState,
  );
  const [disconnectState, disconnectAction, disconnectPending] = useActionState(
    disconnectOkx,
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
        <span className="row-span-2 grid size-11 place-items-center rounded-xl bg-slate-100/10 font-mono text-xs font-semibold text-slate-100">
          OKX
        </span>
        <CardTitle className="col-start-2">OKX</CardTitle>
        <CardDescription className="col-start-2">
          Trading + funding balances, fills, deposits, and withdrawals
        </CardDescription>
        <Badge
          variant="outline"
          className={
            connected
              ? "col-start-3 row-span-2 row-start-1 border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-300"
              : connection?.status === "ERROR"
                ? "col-start-3 row-span-2 row-start-1 border-rose-400/20 bg-rose-400/10 text-[10px] text-rose-300"
                : "col-start-3 row-span-2 row-start-1 border-border text-[10px] text-muted-foreground"
          }
        >
          {connected && <Check className="size-3" />}
          {connected
            ? "Connected"
            : connection?.status === "ERROR"
              ? "Needs attention"
              : credentialsSaved
                ? "Saved"
                : "Not connected"}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {credentialsSaved && connection ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs">
              <p className="text-muted-foreground">API credentials</p>
              <p className="mt-1 flex items-center gap-1 font-medium text-emerald-300">
                <KeyRound className="size-3" /> Encrypted and saved
              </p>
            </div>
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs">
              <p className="text-muted-foreground">Permissions</p>
              <p
                className={`mt-1 flex items-center gap-1 font-medium ${connection.readOnly ? "text-emerald-300" : "text-muted-foreground"}`}
              >
                <ShieldCheck className="size-3" />
                {connection.readOnly ? "Read only" : "Pending verification"}
                {connection.ipRestricted ? " · IP restricted" : ""}
              </p>
            </div>
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs sm:col-span-2">
              <p className="text-muted-foreground">Last synchronization</p>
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
            data-keeper-ignore="true"
            data-rf-autofill="false"
            className="space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="okx-credential-a">API key</Label>
                <Input
                  id="okx-credential-a"
                  name="okxCredentialA"
                  type="text"
                  autoComplete="one-time-code"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-bwignore="true"
                  data-lpignore="true"
                  data-form-type="other"
                  data-keeper-ignore="true"
                  data-rf-autofill="false"
                  required
                  minLength={8}
                  className="font-mono [-webkit-text-security:disc]"
                  placeholder="Paste your read-only API key"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="okx-credential-b">Secret key</Label>
                <Input
                  id="okx-credential-b"
                  name="okxCredentialB"
                  type="text"
                  autoComplete="one-time-code"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-bwignore="true"
                  data-lpignore="true"
                  data-form-type="other"
                  data-keeper-ignore="true"
                  data-rf-autofill="false"
                  required
                  minLength={8}
                  className="font-mono [-webkit-text-security:disc]"
                  placeholder="Paste your Secret key"
                />
              </div>
              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="okx-credential-c">Passphrase</Label>
                <Input
                  id="okx-credential-c"
                  name="okxCredentialC"
                  type="text"
                  autoComplete="one-time-code"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore
                  data-bwignore="true"
                  data-lpignore="true"
                  data-form-type="other"
                  data-keeper-ignore="true"
                  data-rf-autofill="false"
                  required
                  className="font-mono [-webkit-text-security:disc]"
                  placeholder="The Passphrase chosen when creating the API key"
                />
              </div>
            </div>
            <div className="space-y-2 rounded-lg border border-border/70 bg-background/35 p-3 text-[11px] text-muted-foreground">
              <p className="flex items-center gap-2 text-foreground">
                <KeyRound className="size-3.5 text-primary" /> Required OKX
                settings
              </p>
              <p>Enable Read only. Do not enable Trade or Withdraw.</p>
              <p>
                Bind your server IP address when possible. Production trading
                keys only.
              </p>
              <a
                href="https://www.okx.com/account/my-api"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                Open OKX API settings <ExternalLink className="size-3" />
              </a>
            </div>
            <SubmitButton pendingLabel="Validating and syncing…">
              Connect and sync OKX
            </SubmitButton>
          </form>
        )}

        {(state?.message || connection?.lastError) && (
          <p
            role="status"
            className={`rounded-lg border p-3 text-xs ${state?.status === "success" ? "border-emerald-400/20 bg-emerald-400/8 text-emerald-300" : "border-rose-400/20 bg-rose-400/8 text-rose-300"}`}
          >
            {state?.message || connection?.lastError}
          </p>
        )}
      </CardContent>

      {credentialsSaved && connection && (
        <CardFooter className="gap-2 border-border/70 bg-background/25">
          <form action={syncAction} className="flex-1">
            <input type="hidden" name="connectionId" value={connection.id} />
            <SubmitButton pendingLabel="Synchronizing…">
              <RefreshCw className="size-3.5" />
              {connected ? "Sync now" : "Retry validation and sync"}
            </SubmitButton>
          </form>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="icon">
                <Unplug className="size-3.5" />
                <span className="sr-only">Disconnect OKX</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Disconnect OKX?</AlertDialogTitle>
                <AlertDialogDescription>
                  The encrypted API credentials will be deleted immediately.
                  Previously synchronized portfolio records will be retained.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <form action={disconnectAction} className="space-y-4">
                <SensitiveActionMfaField
                  id="okx-disconnect-mfa"
                  required={mfaRequired}
                  state={disconnectState}
                />
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep connected</AlertDialogCancel>
                  <input
                    type="hidden"
                    name="connectionId"
                    value={connection.id}
                  />
                  <AlertDialogAction type="submit" disabled={disconnectPending}>
                    {disconnectPending ? "Verifying…" : "Disconnect"}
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
