"use client";

import { useActionState, useRef, useState } from "react";
import {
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
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { importSchwabCsv } from "@/modules/imports/schwab-actions";
import { initialSchwabImportState } from "@/modules/imports/schwab-import-state";
import { useI18n } from "@/i18n/context";

const SCHWAB_POSITIONS_URL =
  "https://client.schwab.com/app/accounts/positions/#/";
const SCHWAB_TRANSACTIONS_URL =
  "https://client.schwab.com/app/accounts/history/#/";

function CsvDropZone({
  name,
  file,
  onSelect,
  emptyLabel,
}: {
  name: string;
  file: File | null;
  onSelect: (file: File | null) => void;
  emptyLabel: string;
}) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function selectFiles(files: FileList | null) {
    onSelect(files?.[0] ?? null);
    if (inputRef.current && files) inputRef.current.files = files;
  }

  return (
    <label
      className={cn(
        "mt-3 flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center transition-colors",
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
        name={name}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        onChange={(event) => selectFiles(event.target.files)}
      />
      {file ? (
        <>
          <FileSpreadsheet className="size-6 text-primary" />
          <span className="mt-2 max-w-full truncate text-xs font-medium">
            {file.name}
          </span>
          <span className="mt-1 text-[11px] text-muted-foreground">
            {(file.size / 1024).toFixed(1)} KB · {t("Click to replace")}
          </span>
        </>
      ) : (
        <>
          <UploadCloud className="size-6 text-primary" />
          <span className="mt-2 text-xs font-medium">{emptyLabel}</span>
        </>
      )}
    </label>
  );
}

export function SchwabCsvImportDialog({ imported }: { imported: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [positionsFile, setPositionsFile] = useState<File | null>(null);
  const [transactionsFile, setTransactionsFile] = useState<File | null>(null);
  const [state, action, pending] = useActionState(
    importSchwabCsv,
    initialSchwabImportState,
  );

  function submit(formData: FormData) {
    if (positionsFile) formData.set("positionsCsvFile", positionsFile);
    if (transactionsFile) formData.set("transactionsCsvFile", transactionsFile);
    action(formData);
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="flex-1">
          <UploadCloud className="size-3.5" />
          {imported ? t("Update from CSV") : t("Import positions")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="max-h-[90vh] overflow-y-auto sm:!max-w-2xl">
        <AlertDialogHeader className="items-start text-left">
          <AlertDialogTitle>{t("Import Schwab account data")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              "Import a positions snapshot, transaction history, or both. Files are matched to the Schwab account ending in the export and never merged with another broker holding the same symbol.",
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <form action={submit} className="space-y-3">
          <section className="grid grid-cols-[2rem_1fr] gap-x-3 rounded-xl border border-border/70 bg-background/30 p-3.5">
            <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              1
            </span>
            <div>
              <h3 className="text-sm font-medium">
                {t("Export your Schwab positions")}
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {t(
                  "Open Schwab Positions, select the account, then use Export to download the Individual-Positions CSV.",
                )}
              </p>
              <Button
                asChild
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
              >
                <a href={SCHWAB_POSITIONS_URL} target="_blank" rel="noreferrer">
                  {t("Open Schwab positions")}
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
              <h3 className="text-sm font-medium">{t("Upload the CSV")}</h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {t(
                  "Drop the original positions CSV below. You may import this file, the transactions file in step 4, or both. Maximum size: 5 MB.",
                )}
              </p>
              <CsvDropZone
                name="positionsCsvFile"
                file={positionsFile}
                onSelect={setPositionsFile}
                emptyLabel={t(
                  "Drop the positions CSV here, or click to choose",
                )}
              />
            </div>
          </section>

          <section className="grid grid-cols-[2rem_1fr] gap-x-3 rounded-xl border border-border/70 bg-background/30 p-3.5">
            <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              3
            </span>
            <div>
              <h3 className="text-sm font-medium">
                {t("Export your Schwab transactions")}
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {t(
                  "Open Schwab History, choose the same account and date range, then export the transactions CSV.",
                )}
              </p>
              <Button
                asChild
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
              >
                <a
                  href={SCHWAB_TRANSACTIONS_URL}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("Open Schwab history")}
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          </section>

          <section className="grid grid-cols-[2rem_1fr] gap-x-3 rounded-xl border border-border/70 bg-background/30 p-3.5">
            <span className="grid size-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              4
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-medium">
                {t("Upload the transactions CSV")}
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {t(
                  "Overlapping exports are safe: previously imported transactions are recognized and not duplicated. Maximum size: 5 MB.",
                )}
              </p>
              <CsvDropZone
                name="transactionsCsvFile"
                file={transactionsFile}
                onSelect={setTransactionsFile}
                emptyLabel={t(
                  "Drop the transactions CSV here, or click to choose",
                )}
              />
            </div>
          </section>

          {state.message ? (
            <div
              role="status"
              className={cn(
                "rounded-lg border p-3 text-xs",
                state.status === "success"
                  ? "border-emerald-400/20 bg-emerald-400/8 text-emerald-700 dark:text-emerald-300"
                  : state.status === "preview"
                    ? "border-amber-400/20 bg-amber-400/8 text-amber-800 dark:text-amber-200"
                    : "border-rose-400/20 bg-rose-400/8 text-rose-700 dark:text-rose-300",
              )}
            >
              <p>{t(state.message)}</p>
              {state.previewLines ? (
                <ul className="mt-2 list-disc space-y-1 pl-4">
                  {state.previewLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <AlertDialogFooter className="mx-0 mb-0 -mr-4 -ml-4">
            <AlertDialogCancel type="button">{t("Cancel")}</AlertDialogCancel>
            <Button
              type="submit"
              disabled={(!positionsFile && !transactionsFile) || pending}
            >
              {pending ? (
                <RefreshCw className="size-3.5 animate-spin" />
              ) : (
                <UploadCloud className="size-3.5" />
              )}
              {pending
                ? state.status === "preview"
                  ? t("Confirming…")
                  : t("Checking…")
                : state.status === "preview"
                  ? t("Confirm import")
                  : t("Preview changes")}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
