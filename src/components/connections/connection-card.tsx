"use client";

import { useState } from "react";
import { Check, FilePlus2, RefreshCw, ShieldCheck, Unplug } from "lucide-react";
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
import type { BrokerConnectionSummary } from "@/modules/portfolio/types";

export function ConnectionCard({
  connection,
}: {
  connection: BrokerConnectionSummary;
}) {
  const [connected, setConnected] = useState(connection.connected);
  const initials =
    connection.broker === "Binance"
      ? "BN"
      : connection.broker === "Schwab"
        ? "CS"
        : "FT";
  return (
    <Card className="border-0 bg-card/75 shadow-none">
      <CardHeader className="grid-cols-[auto_1fr_auto] items-center gap-x-3">
        <span className="row-span-2 grid size-11 place-items-center rounded-xl bg-muted font-mono text-xs font-semibold">
          {initials}
        </span>
        <CardTitle className="col-start-2">{connection.broker}</CardTitle>
        <CardDescription className="col-start-2">
          {connection.broker === "Firstrade"
            ? "CSV & manual entry"
            : "Read-only API connection"}
        </CardDescription>
        <Badge
          variant="outline"
          className={
            connected
              ? "col-start-3 row-span-2 row-start-1 border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-300"
              : "col-start-3 row-span-2 row-start-1 border-border text-[10px] text-muted-foreground"
          }
        >
          {connected && <Check className="size-3" />}
          {connected ? "Connected" : "Disconnected"}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex justify-between rounded-lg bg-background/40 px-3 py-2.5 text-xs">
          <span className="text-muted-foreground">Last synchronization</span>
          <span>{connection.lastSync}</span>
        </div>
        <div className="flex justify-between rounded-lg bg-background/40 px-3 py-2.5 text-xs">
          <span className="text-muted-foreground">Access</span>
          <span className="flex items-center gap-1 text-emerald-300">
            <ShieldCheck className="size-3" />
            Read only
          </span>
        </div>
      </CardContent>
      <CardFooter className="gap-2 border-border/70 bg-background/25">
        {connection.broker === "Firstrade" ? (
          <>
            <Button size="sm" className="flex-1">
              <FilePlus2 className="size-3.5" />
              Import CSV
            </Button>
            <Button size="sm" variant="outline">
              Add manually
            </Button>
          </>
        ) : connected ? (
          <>
            <Button size="sm" className="flex-1">
              <RefreshCw className="size-3.5" />
              Sync now
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Unplug className="size-3.5" />
                  <span className="sr-only">
                    Disconnect {connection.broker}
                  </span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Disconnect {connection.broker}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    HODL will stop synchronizing this broker. Existing portfolio
                    history will be kept until you choose to delete it
                    separately.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep connected</AlertDialogCancel>
                  <AlertDialogAction onClick={() => setConnected(false)}>
                    Disconnect
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : (
          <Button
            size="sm"
            className="w-full"
            onClick={() => setConnected(true)}
          >
            Connect {connection.broker}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
