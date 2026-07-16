import { ExternalLink, Landmark, LockKeyhole } from "lucide-react";
import { SchwabCsvImportDialog } from "@/components/connections/schwab-csv-import-dialog";
import { DeleteImportedDataDialog } from "@/components/connections/delete-imported-data-dialog";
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
import { getTranslations } from "@/i18n/server";

interface SchwabConnectionView {
  authorized: boolean;
  status: "CONNECTED" | "DISCONNECTED" | "ERROR" | "PENDING";
  lastError: string | null;
  tokenExpiresAt: string;
  csvImported: boolean;
  csvPositionsImported: boolean;
  csvTransactionsImported: boolean;
  csvAccountCount: number;
  csvLastSync: string;
  csvLastFileName: string | null;
  csvRows: number;
  csvTransactionsLastSync: string;
  csvTransactionsLastFileName: string | null;
  csvTransactionRows: number;
}

interface SchwabConnectionCardProps {
  configured: boolean;
  connection: SchwabConnectionView | null;
  mfaRequired: boolean;
  notice?: string;
}

export async function SchwabConnectionCard({
  configured,
  connection,
  mfaRequired,
  notice,
}: SchwabConnectionCardProps) {
  const { t } = await getTranslations();
  const authorized = connection?.authorized ?? false;
  const csvImported = connection?.csvImported ?? false;
  const connected = authorized || csvImported;

  return (
    <Card className="max-w-2xl border-0 bg-card/75 shadow-none">
      <CardHeader className="grid-cols-[auto_1fr_auto] items-center gap-x-3">
        <span className="row-span-2 grid size-11 place-items-center rounded-xl bg-sky-400/12 text-sky-300">
          <Landmark className="size-5" />
        </span>
        <CardTitle className="col-start-2">Charles Schwab</CardTitle>
        <CardDescription className="col-start-2">
          {t("Brokerage accounts, positions, balances, and transactions")}
        </CardDescription>
        <Badge
          variant="outline"
          className={
            connected
              ? "col-start-3 row-span-2 row-start-1 border-emerald-400/20 bg-emerald-400/10 text-[10px] text-emerald-700 dark:text-emerald-300"
              : "col-start-3 row-span-2 row-start-1 border-border text-[10px] text-muted-foreground"
          }
        >
          {authorized
            ? t("Authorized")
            : csvImported
              ? t("CSV imported")
              : t("Not connected")}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-lg border border-border/70 bg-background/35 p-3 text-xs text-muted-foreground">
          <p className="flex items-center gap-2 text-foreground">
            <LockKeyhole className="size-3.5 text-primary" />{" "}
            {t("Secure Schwab authorization")}
          </p>
          <p className="mt-2">
            {t(
              "You will sign in on Schwab and choose which accounts HODL may read. HODL never receives or stores your Schwab password.",
            )}
          </p>
          {authorized && connection ? (
            <p className="mt-2">
              {t("Access token")}: {connection.tokenExpiresAt}
            </p>
          ) : null}
          {!configured ? (
            <p className="mt-2">
              {t(
                "OAuth developer configuration is unavailable. CSV import remains available.",
              )}
            </p>
          ) : null}
        </div>

        {csvImported && connection ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs">
              <p className="text-muted-foreground">{t("CSV accounts")}</p>
              <p className="mt-1 font-medium">
                {t("{count} accounts", { count: connection.csvAccountCount })}
              </p>
            </div>
            <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs">
              <p className="text-muted-foreground">
                {t("Positions / transactions")}
              </p>
              <p className="mt-1 font-medium">
                {t("{positions} / {transactions} rows", {
                  positions: connection.csvRows,
                  transactions: connection.csvTransactionRows,
                })}
              </p>
            </div>
            {connection.csvPositionsImported ? (
              <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs sm:col-span-2">
                <p className="text-muted-foreground">
                  {t("Last positions snapshot")}
                </p>
                <p className="mt-1 font-medium">
                  {connection.csvLastSync}
                  {connection.csvLastFileName
                    ? ` · ${connection.csvLastFileName}`
                    : ""}
                </p>
              </div>
            ) : null}
            {connection.csvTransactionsImported ? (
              <div className="rounded-lg bg-background/40 px-3 py-2.5 text-xs sm:col-span-2">
                <p className="text-muted-foreground">
                  {t("Last transactions import")}
                </p>
                <p className="mt-1 font-medium">
                  {connection.csvTransactionsLastSync}
                  {connection.csvTransactionsLastFileName
                    ? ` · ${connection.csvTransactionsLastFileName}`
                    : ""}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        {(notice || connection?.lastError) && (
          <p
            role="status"
            className="rounded-lg border border-primary/20 bg-primary/8 p-3 text-xs text-primary"
          >
            {t(notice || connection?.lastError || "")}
          </p>
        )}
      </CardContent>

      <CardFooter className="flex-col items-stretch gap-2 border-border/70 bg-background/25 sm:flex-row">
        <form action={startSchwabOAuth} className="flex-1">
          <Button type="submit" className="w-full" disabled={!configured}>
            <ExternalLink className="size-3.5" />
            {authorized ? t("Reauthorize Schwab") : t("Connect Schwab")}
          </Button>
        </form>
        <SchwabCsvImportDialog imported={csvImported} />
        {csvImported ? (
          <DeleteImportedDataDialog broker="SCHWAB" mfaRequired={mfaRequired} />
        ) : null}
      </CardFooter>
    </Card>
  );
}
