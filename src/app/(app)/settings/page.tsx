import { auth } from "@/auth";
import { MfaSettingsCard } from "@/components/settings/mfa-settings-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getMfaSettings } from "@/modules/auth/services/mfa-service";

export default async function SettingsPage() {
  const session = await auth();
  const mfa = session?.user?.id
    ? await getMfaSettings(session.user.id)
    : { enabled: false, enabledAt: null, unusedRecoveryCodes: 0 };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Preferences, security, and portfolio conventions.
        </p>
      </div>
      <Tabs defaultValue="portfolio" className="max-w-3xl">
        <TabsList>
          <TabsTrigger value="portfolio">Portfolio</TabsTrigger>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>
        <TabsContent value="portfolio">
          <Card className="mt-4 border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>Portfolio preferences</CardTitle>
              <CardDescription>
                Choose how HODL displays and calculates your portfolio.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-2">
                <Label htmlFor="base-currency">Base currency</Label>
                <Select defaultValue="USD">
                  <SelectTrigger id="base-currency" className="max-w-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD — US Dollar</SelectItem>
                    <SelectItem value="HKD">HKD — Hong Kong Dollar</SelectItem>
                    <SelectItem value="CNY">CNY — Chinese Yuan</SelectItem>
                    <SelectItem value="USDT">USDT — Tether</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  All account values are converted to this currency using the
                  latest available rate.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="cost-method">Cost basis method</Label>
                <Input
                  id="cost-method"
                  value="Average cost"
                  readOnly
                  className="max-w-xs"
                />
                <p className="text-[11px] text-muted-foreground">
                  Buys include fees in cost basis; sell fees reduce realized
                  proceeds.
                </p>
              </div>
            </CardContent>
            <CardFooter className="justify-end border-border/70 bg-background/25">
              <Button size="sm">Save changes</Button>
            </CardFooter>
          </Card>
        </TabsContent>
        <TabsContent value="profile">
          <Card className="mt-4 border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>
                Your display name and sign-in email.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={session?.user?.name || ""} readOnly />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={session?.user?.email || ""}
                  readOnly
                />
                <p className="text-[11px] text-muted-foreground">
                  Managed by your Google account.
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
                ? mfa.enabledAt.toLocaleString("en-US", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : null
            }
            unusedRecoveryCodes={mfa.unusedRecoveryCodes}
          />
          <Card className="mt-4 border-0 bg-card/75 shadow-none">
            <CardHeader>
              <CardTitle>Security</CardTitle>
              <CardDescription>
                Sessions and stored connection credentials.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm">
                Broker secrets use AES-256-GCM authenticated encryption. They
                are only decrypted inside server-side adapter calls.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
