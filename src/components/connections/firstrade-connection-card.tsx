"use client";

import { useRef, useState } from "react";
import { useActionState } from "react";
import {
  Check,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  UploadCloud,
} from "lucide-react";
import {
  AlertDialog,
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
import { cn } from "@/lib/utils";
import { importFirstradeCsv } from "@/modules/imports/firstrade-actions";
import { initialFirstradeImportState } from "@/modules/imports/firstrade-import-state";

const FIRSTRADE_EXPORT_URL =
  "https://invest.firstrade.com/app/content/myaccount/taxcenter?h=overview&l=tax_download";

interface FirstradeConnectionView {
  connected: boolean;
  accountCount: number;
  lastSync: string;
  lastFileName: string | null;
  importedRows: number;
  lastError: string | null;
}

export function FirstradeConnectionCard({
  connection,
}: {
  connection: FirstradeConnectionView | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [state, action, pending] = useActionState(
    importFirstradeCsv,
    initialFirstradeImportState,
  );

  function selectFiles(files: FileList | null) {
    const file = files?.[0] ?? null;
    setSelectedFile(file);
    if (inputRef.current && files) inputRef.current.files = files;
  }

  return (
    <Card className="max-w-2xl border-0 bg-card/75 shadow-none">
      <CardHeader className="grid-cols-[auto_1fr_auto] items-center gap-x-3">
        <span className="row-span-2 grid size-11 place-items-center rounded-xl bg-indigo-400/12 font-mono text-xs font-semibold text-indigo-300">
          FT
        </span>
        <CardTitle className="col-start-2">Firstrade</CardTitle>
        <CardDescription className="col-start-2">
          Transactions and open positions from an official account-history CSV
        </CardDescription>
        <Badge
          variant="outline"
          className={
            connection?.connected
              ? "col-start-3 row-span-2 row-start-1 border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-300"
              : "col-start-3 row-span-2 row-start-1 border-border text-[10px] text-muted-foreground"
          }
        >
          {connection?.connected && <Check className="size-3" />}
          {connection?.connected ? "Imported" : "Not imported"}
        </Badge>
      </CardHeader>

      <CardContent>
        {connection?.connected ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs">
              <p className="text-muted-foreground">Firstrade accounts</p>
              <p className="mt-1 font-medium">
                {connection.accountCount} account
                {connection.accountCount === 1 ? "" : "s"}
              </p>
            </div>
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs">
              <p className="text-muted-foreground">Imported rows</p>
              <p className="mt-1 font-medium">{connection.importedRows}</p>
            </div>
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs sm:col-span-2">
              <p className="text-muted-foreground">Last CSV synchronization</p>
              <p className="mt-1 font-medium">
                {connection.lastSync}
                {connection.lastFileName ? ` · ${connection.lastFileName}` : ""}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-border/70 bg-background/35 p-3 text-xs text-muted-foreground">
            Firstrade does not provide this account-history data through a
            public API. Export the official CSV, then upload it here whenever
            you want to synchronize. Live prices are not included in this file.
          </div>
        )}
        {connection?.lastError ? (
          <p className="mt-3 rounded-lg border border-rose-400/20 bg-rose-400/8 p-3 text-xs text-rose-300">
            {connection.lastError}
          </p>
        ) : null}
      </CardContent>

      <CardFooter className="border-border/70 bg-background/25">
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogTrigger asChild>
            <Button className="w-full">
              <RefreshCw className="size-3.5" />
              {connection?.connected
                ? "Sync with a new CSV"
                : "Import Firstrade CSV"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="sm:!max-w-xl">
            <AlertDialogHeader className="items-start text-left">
              <AlertDialogTitle>Import from Firstrade</AlertDialogTitle>
              <AlertDialogDescription>
                Export the latest account-history file, then upload it without
                editing the CSV. Existing transactions are automatically
                deduplicated.
              </AlertDialogDescription>
            </AlertDialogHeader>

            <form action={action} className="space-y-3">
              <section className="grid grid-cols-[2rem_1fr] gap-x-3 rounded-xl border border-border/70 bg-background/30 p-3.5">
                <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  1
                </span>
                <div>
                  <h3 className="text-sm font-medium">
                    Export your Firstrade CSV
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    On Firstrade, choose Excel CSV Files, select the account and
                    widest date range, then download it.
                  </p>
                  <Button
                    asChild
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                  >
                    <a
                      href={FIRSTRADE_EXPORT_URL}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open Firstrade export page
                      <ExternalLink className="size-3.5" />
                    </a>
                  </Button>
                </div>
              </section>

              <section className="grid grid-cols-[2rem_1fr] gap-x-3 rounded-xl border border-border/70 bg-background/30 p-3.5">
                <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  2
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-medium">Upload the CSV</h3>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Drop the original{" "}
                    <span className="font-mono">FT_CSV_*.csv</span> file below.
                    Maximum file size: 5 MB.
                  </p>
                  <label
                    className={cn(
                      "mt-3 flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center transition-colors",
                      dragging
                        ? "border-primary bg-primary/10"
                        : "border-border bg-card/30 hover:border-primary/40 hover:bg-primary/5",
                    )}
                    onDragEnter={(event) => {
                      event.preventDefault();
                      setDragging(true);
                    }}
                    onDragOver={(event) => event.preventDefault()}
                    onDragLeave={(event) => {
                      event.preventDefault();
                      setDragging(false);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragging(false);
                      selectFiles(event.dataTransfer.files);
                    }}
                  >
                    <input
                      ref={inputRef}
                      name="csvFile"
                      type="file"
                      accept=".csv,text/csv"
                      required
                      className="sr-only"
                      onChange={(event) => selectFiles(event.target.files)}
                    />
                    {selectedFile ? (
                      <>
                        <FileSpreadsheet className="size-6 text-primary" />
                        <span className="mt-2 max-w-full truncate text-xs font-medium">
                          {selectedFile.name}
                        </span>
                        <span className="mt-1 text-[11px] text-muted-foreground">
                          {(selectedFile.size / 1024).toFixed(1)} KB · Click to
                          replace
                        </span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="size-6 text-primary" />
                        <span className="mt-2 text-xs font-medium">
                          Drop the CSV here, or click to choose
                        </span>
                      </>
                    )}
                  </label>
                </div>
              </section>

              {state.message ? (
                <p
                  role="status"
                  className={cn(
                    "rounded-lg border p-3 text-xs",
                    state.status === "success"
                      ? "border-emerald-400/20 bg-emerald-400/8 text-emerald-300"
                      : "border-rose-400/20 bg-rose-400/8 text-rose-300",
                  )}
                >
                  {state.message}
                </p>
              ) : null}

              <AlertDialogFooter className="mx-0 mb-0 -mr-4 -ml-4">
                <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
                <Button type="submit" disabled={!selectedFile || pending}>
                  {pending ? (
                    <RefreshCw className="size-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="size-3.5" />
                  )}
                  {pending ? "Importing…" : "Import and synchronize"}
                </Button>
              </AlertDialogFooter>
            </form>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}
