import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Clock3,
  Search,
  ServerCog,
} from "lucide-react";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAdminApiLogs } from "@/modules/admin/services/admin-data";
import {
  parseAdminPage,
  parseAdminSearch,
  parseApiLogProvider,
  parseApiLogStatus,
} from "@/modules/admin/services/admin-query";
import { getTranslations } from "@/i18n/server";

function formatDate(value: Date, locale: string): string {
  return value.toLocaleString(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default async function AdminApiLogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    q?: string;
    provider?: string;
    status?: string;
  }>;
}) {
  const params = await searchParams;
  const page = parseAdminPage(params.page);
  const search = parseAdminSearch(params.q);
  const provider = parseApiLogProvider(params.provider);
  const status = parseApiLogStatus(params.status);
  const [data, { t, locale }] = await Promise.all([
    getAdminApiLogs({ page, search, provider, status }),
    getTranslations(),
  ]);
  const errorRate = data.summary.allCount
    ? (data.summary.errorCount / data.summary.allCount) * 100
    : 0;
  const summary = [
    {
      label: t("Requests retained"),
      value: data.summary.allCount.toLocaleString(),
      icon: Activity,
      tone: "text-primary",
    },
    {
      label: t("Error rate"),
      value: `${errorRate.toFixed(1)}%`,
      icon: AlertTriangle,
      tone:
        errorRate > 5
          ? "text-rose-700 dark:text-rose-300"
          : "text-emerald-700 dark:text-emerald-300",
    },
    {
      label: t("Errors · 24 hours"),
      value: data.summary.recentErrorCount.toLocaleString(),
      icon: ServerCog,
      tone: "text-amber-800 dark:text-amber-300",
    },
    {
      label: t("Average latency"),
      value: `${data.summary.averageDurationMs} ms`,
      icon: Clock3,
      tone: "text-sky-300",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map((item) => (
          <Card key={item.label} className="border-border/70 bg-card/60">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-[11px] text-muted-foreground">
                  {item.label}
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold">
                  {item.value}
                </p>
              </div>
              <span
                className={`grid size-9 place-items-center rounded-lg bg-background/60 ${item.tone}`}
              >
                <item.icon className="size-4" />
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden border-border/70 bg-card/60">
        <CardHeader className="gap-4 border-b border-border/70">
          <div>
            <CardTitle className="text-base">
              {t("External API logs")}
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {t(
                "Sanitized request outcomes retained for 30 days. Secrets and response bodies are never logged.",
              )}
            </p>
          </div>
          <form
            className="grid gap-2 md:grid-cols-[minmax(220px,1fr)_160px_160px_auto]"
            role="search"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={search}
                maxLength={100}
                aria-label={t("Search API logs")}
                placeholder={t("Endpoint, email, or error")}
                className="h-9 pl-9"
              />
            </div>
            <select
              name="provider"
              defaultValue={provider}
              aria-label={t("Filter by API provider")}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{t("All providers")}</option>
              {data.providers.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <select
              name="status"
              defaultValue={status}
              aria-label={t("Filter by API result")}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">{t("All results")}</option>
              <option value="error">{t("Errors only")}</option>
              <option value="success">{t("Successful only")}</option>
            </select>
            <div className="flex gap-2">
              <Button type="submit" size="sm">
                {t("Apply")}
              </Button>
              {search || provider || status !== "all" ? (
                <Button asChild type="button" size="sm" variant="outline">
                  <Link href="/admin/api-logs">{t("Clear")}</Link>
                </Button>
              ) : null}
            </div>
          </form>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Result")}</TableHead>
              <TableHead>{t("Provider / operation")}</TableHead>
              <TableHead>{t("User")}</TableHead>
              <TableHead>{t("Response")}</TableHead>
              <TableHead>{t("Error")}</TableHead>
              <TableHead>{t("Time")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.logs.length ? (
              data.logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={
                        log.status === "ERROR"
                          ? "border-rose-400/20 bg-rose-400/8 text-rose-700 dark:text-rose-300"
                          : "border-emerald-400/20 bg-emerald-400/8 text-emerald-700 dark:text-emerald-300"
                      }
                    >
                      {log.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{log.provider}</p>
                    <p className="max-w-72 truncate font-mono text-[11px] text-muted-foreground">
                      {log.method} {log.operation}
                    </p>
                  </TableCell>
                  <TableCell className="max-w-52 truncate text-xs text-muted-foreground">
                    {log.user?.email || t("System")}
                  </TableCell>
                  <TableCell>
                    <p className="font-mono text-xs">{log.statusCode ?? "—"}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {log.durationMs} ms
                    </p>
                  </TableCell>
                  <TableCell>
                    {log.errorMessage ? (
                      <div className="max-w-80">
                        {log.errorCode ? (
                          <p className="font-mono text-[10px] text-rose-700 dark:text-rose-300">
                            {log.errorCode}
                          </p>
                        ) : null}
                        <p
                          className="truncate text-xs text-rose-700/90 dark:text-rose-200/90"
                          title={log.errorMessage}
                        >
                          {log.errorMessage}
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDate(log.createdAt, locale)}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center">
                  <p className="text-sm font-medium">
                    {t("No API logs found")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("Logs appear after the next external API request.")}
                  </p>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <AdminPagination
          basePath="/admin/api-logs"
          page={page}
          totalPages={data.totalPages}
          query={{
            q: search || undefined,
            provider: provider || undefined,
            status: status === "all" ? undefined : status,
          }}
        />
      </Card>
    </div>
  );
}
