import { ExternalLink, Landmark, LockKeyhole } from "lucide-react";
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
import { startSchwabOAuth } from "@/modules/broker-connections/schwab-actions";

interface SchwabConnectionView {
  authorized: boolean;
  status: "CONNECTED" | "DISCONNECTED" | "ERROR" | "PENDING";
  lastError: string | null;
  tokenExpiresAt: string;
}

interface SchwabConnectionCardProps {
  configured: boolean;
  connection: SchwabConnectionView | null;
  notice?: string;
}

export function SchwabConnectionCard({
  configured,
  connection,
  notice,
}: SchwabConnectionCardProps) {
  const authorized = connection?.authorized ?? false;

  return (
    <Card className="max-w-2xl border-0 bg-card/75 shadow-none">
      <CardHeader className="grid-cols-[auto_1fr_auto] items-center gap-x-3">
        <span className="row-span-2 grid size-11 place-items-center rounded-xl bg-sky-400/12 text-sky-300">
          <Landmark className="size-5" />
        </span>
        <CardTitle className="col-start-2">Charles Schwab</CardTitle>
        <CardDescription className="col-start-2">
          Brokerage accounts, positions, balances, and transactions
        </CardDescription>
        <Badge
          variant="outline"
          className={
            authorized
              ? "col-start-3 row-span-2 row-start-1 border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-300"
              : "col-start-3 row-span-2 row-start-1 border-border text-[10px] text-muted-foreground"
          }
        >
          {authorized ? "Authorized" : "Not connected"}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-lg border border-border/70 bg-background/35 p-3 text-xs text-muted-foreground">
          <p className="flex items-center gap-2 text-foreground">
            <LockKeyhole className="size-3.5 text-primary" /> Secure Schwab
            authorization
          </p>
          <p className="mt-2">
            You will sign in on Schwab and choose which accounts HODL may read.
            HODL never receives or stores your Schwab password.
          </p>
          {authorized && connection ? (
            <p className="mt-2">Access token: {connection.tokenExpiresAt}</p>
          ) : null}
        </div>

        {(notice || connection?.lastError) && (
          <p
            role="status"
            className="rounded-lg border border-primary/20 bg-primary/8 p-3 text-xs text-primary"
          >
            {notice || connection?.lastError}
          </p>
        )}
      </CardContent>

      <CardFooter className="border-border/70 bg-background/25">
        <form action={startSchwabOAuth} className="w-full">
          <Button type="submit" className="w-full" disabled={!configured}>
            <ExternalLink className="size-3.5" />
            {authorized ? "Reauthorize Schwab" : "Connect Schwab"}
          </Button>
        </form>
        {!configured ? (
          <p className="ml-3 text-[11px] text-muted-foreground">
            Developer app configuration required
          </p>
        ) : null}
      </CardFooter>
    </Card>
  );
}
