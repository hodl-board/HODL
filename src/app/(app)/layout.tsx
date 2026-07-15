import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppShell } from "@/components/layout/app-shell";
import { isAdminEmail } from "@/modules/admin/services/admin-access";
import { isMfaRequiredForSession } from "@/modules/auth/services/current-user";

export default async function ApplicationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (
    await isMfaRequiredForSession({
      userId: session.user.id,
      loginSessionId: session.loginSessionId,
    })
  ) {
    redirect("/mfa?callbackUrl=/dashboard");
  }
  return (
    <AppShell
      user={session.user}
      loginSessionId={session.loginSessionId}
      isAdmin={isAdminEmail(session.user.email)}
    >
      {children}
    </AppShell>
  );
}
