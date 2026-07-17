import Link from "next/link";
import { KeyRound, Search, ShieldCheck, UserCheck, Users } from "lucide-react";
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
import { getAdminUsers } from "@/modules/admin/services/admin-data";
import {
  parseAdminPage,
  parseAdminSearch,
} from "@/modules/admin/services/admin-query";
import { getTranslations } from "@/i18n/server";

function formatDate(value: Date, locale: string): string {
  return value.toLocaleString(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const params = await searchParams;
  const page = parseAdminPage(params.page);
  const search = parseAdminSearch(params.q);
  const [data, { t, locale }] = await Promise.all([
    getAdminUsers({ page, search }),
    getTranslations(),
  ]);
  const summary = [
    { label: t("Matching users"), value: data.total, icon: Users },
    {
      label: t("Verified email"),
      value: data.summary.verified,
      icon: UserCheck,
    },
    { label: t("MFA enabled"), value: data.summary.mfaEnabled, icon: KeyRound },
    {
      label: t("New this week"),
      value: data.summary.recent,
      icon: ShieldCheck,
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
                  {item.value.toLocaleString()}
                </p>
              </div>
              <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="size-4" />
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="overflow-hidden border-border/70 bg-card/60">
        <CardHeader className="gap-4 border-b border-border/70 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">{t("Users")}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Search by name, email address, or user ID.")}
            </p>
          </div>
          <form className="flex w-full gap-2 sm:w-auto" role="search">
            <div className="relative min-w-0 flex-1 sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                name="q"
                defaultValue={search}
                maxLength={100}
                aria-label={t("Search users")}
                placeholder={t("Email, name, or ID")}
                className="h-9 pl-9"
              />
            </div>
            <Button type="submit" size="sm">
              {t("Search")}
            </Button>
            {search ? (
              <Button asChild type="button" size="sm" variant="outline">
                <Link href="/admin/users">{t("Clear")}</Link>
              </Button>
            ) : null}
          </form>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("User")}</TableHead>
              <TableHead>{t("Sign-in")}</TableHead>
              <TableHead>{t("Security")}</TableHead>
              <TableHead>{t("Portfolio")}</TableHead>
              <TableHead>{t("Joined")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.users.length ? (
              data.users.map((user) => {
                const providers = Array.from(
                  new Set([
                    "resend",
                    ...(user.passwordHash ? ["password"] : []),
                    ...user.authAccounts.map(({ provider }) => provider),
                  ]),
                );
                return (
                  <TableRow key={user.id}>
                    <TableCell>
                      <div className="max-w-64">
                        <p className="truncate font-medium">
                          {user.name || t("Unnamed user")}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {user.email}
                        </p>
                        <p className="mt-1 truncate font-mono text-[10px] text-muted-foreground/70">
                          {user.id}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {providers.map((provider) => (
                          <Badge key={provider} variant="outline">
                            {provider === "google"
                              ? "Google"
                              : provider === "password"
                                ? t("Password")
                                : t("Email link")}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <Badge
                          variant="outline"
                          className={
                            user.emailVerified
                              ? "border-emerald-400/20 text-emerald-700 dark:text-emerald-300"
                              : "border-amber-400/20 text-amber-800 dark:text-amber-300"
                          }
                        >
                          {user.emailVerified ? t("Verified") : t("Unverified")}
                        </Badge>
                        {user.mfaEnabledAt ? (
                          <span className="text-[10px] text-primary">
                            {t("MFA enabled")}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="font-mono text-xs">
                        {t("{count} accounts", { count: user._count.accounts })}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {t("{count} connections", {
                          count: user._count.brokerConnections,
                        })}
                      </p>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(user.createdAt, locale)}
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center">
                  <p className="text-sm font-medium">{t("No users found")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("Try a different search term.")}
                  </p>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <AdminPagination
          basePath="/admin/users"
          page={page}
          totalPages={data.totalPages}
          query={{ q: search || undefined }}
        />
      </Card>
    </div>
  );
}
