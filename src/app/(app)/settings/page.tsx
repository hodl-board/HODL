import { auth } from "@/auth";
import { PortfolioPreferencesForm } from "@/components/settings/portfolio-preferences-form";
import { MfaSettingsCard } from "@/components/settings/mfa-settings-card";
import { PasswordSettingsCard } from "@/components/settings/password-settings-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDb } from "@/lib/db";
import { getMfaSettings } from "@/modules/auth/services/mfa-service";
import { getTranslations } from "@/i18n/server";

export default async function SettingsPage() {
  const session = await auth();
  const [{ t, locale }, settings] = await Promise.all([
    getTranslations(),
    session?.user?.id
      ? Promise.all([
          getMfaSettings(session.user.id),
          getDb().user.findUnique({
            where: { id: session.user.id },
            select: {
              baseCurrency: true,
              hideSmallBalances: true,
              passwordHash: true,
            },
          }),
        ])
      : Promise.resolve([
          { enabled: false, enabledAt: null, unusedRecoveryCodes: 0 },
          null,
        ] as const),
  ]);
  const [mfa, preferences] = settings;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("Settings")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("Preferences, security, and portfolio conventions.")}
        </p>
      </div>
      <Tabs defaultValue="portfolio" className="max-w-3xl">
        <TabsList>
          <TabsTrigger value="portfolio">{t("Portfolio")}</TabsTrigger>
          <TabsTrigger value="profile">{t("Profile")}</TabsTrigger>
          <TabsTrigger value="security">{t("Security")}</TabsTrigger>
          <TabsTrigger value="about">{t("About")}</TabsTrigger>
        </TabsList>
        <TabsContent value="portfolio">
          <Card className="mt-4 border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>{t("Portfolio preferences")}</CardTitle>
              <CardDescription>
                {t("Choose how HODL displays and calculates your portfolio.")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PortfolioPreferencesForm
                baseCurrency={preferences?.baseCurrency ?? "USD"}
                hideSmallBalances={preferences?.hideSmallBalances ?? false}
              />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="profile">
          <Card className="mt-4 border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>{t("Profile")}</CardTitle>
              <CardDescription>
                {t("Your display name and sign-in email.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="name">{t("Name")}</Label>
                <Input id="name" value={session?.user?.name || ""} readOnly />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">{t("Email")}</Label>
                <Input
                  id="email"
                  type="email"
                  value={session?.user?.email || ""}
                  readOnly
                />
                <p className="text-[11px] text-muted-foreground">
                  {t("Used for password, email-link, and Google sign-in.")}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="security">
          <MfaSettingsCard
            enabled={mfa.enabled}
            enabledAt={
              mfa.enabledAt
                ? mfa.enabledAt.toLocaleString(
                    locale === "zh-CN" ? "zh-CN" : "en-US",
                    {
                      dateStyle: "medium",
                      timeStyle: "short",
                    },
                  )
                : null
            }
            unusedRecoveryCodes={mfa.unusedRecoveryCodes}
          />
          <PasswordSettingsCard
            hasPassword={Boolean(preferences?.passwordHash)}
          />
          <Card className="mt-4 border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>{t("Security")}</CardTitle>
              <CardDescription>
                {t("Sessions and stored connection credentials.")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm">
                {t(
                  "Broker secrets use AES-256-GCM authenticated encryption. They are only decrypted inside server-side adapter calls.",
                )}
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="about">
          <Card className="mt-4 border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>{t("Open-source HODL")}</CardTitle>
              <CardDescription>
                {t("Review the source code, licenses, and ways to contribute.")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {t(
                  "The HODL server and web application use AGPL-3.0-only. The standalone mobile client uses Apache-2.0.",
                )}
              </p>
              <div className="flex flex-wrap gap-3 text-sm font-medium">
                <a
                  href="https://github.com/hodl-board/HODL"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {t("View source code")}
                </a>
                <a
                  href="https://github.com/hodl-board/HODL/blob/main/LICENSING.md"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {t("License details")}
                </a>
                <a
                  href="https://github.com/hodl-board/HODL/blob/main/CONTRIBUTING.md"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {t("Contribute")}
                </a>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
