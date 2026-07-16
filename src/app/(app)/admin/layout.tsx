import { ShieldCheck } from "lucide-react";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { requireAdminSession } from "@/modules/admin/services/admin-access";
import { getTranslations } from "@/i18n/server";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminSession();
  const { t } = await getTranslations();
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-4" />
            <span className="text-xs font-medium uppercase tracking-[0.14em]">
              {t("Restricted access")}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            {t("Admin console")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("User operations and external API health for HODL.")}
          </p>
        </div>
        <AdminTabs />
      </div>
      {children}
    </div>
  );
}
