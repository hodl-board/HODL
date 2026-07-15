import { LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { EmailSignInForm } from "@/components/auth/email-sign-in-form";
import { GoogleMark } from "@/components/auth/google-mark";
import { BrandMark } from "@/components/brand/brand-mark";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { signInWithGoogle } from "@/modules/auth/actions";
import { isEmailSignInConfigured } from "@/modules/auth/services/email-sign-in-config";
import { isGoogleOAuthConfigured } from "@/modules/auth/services/google-oauth";
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";

const errorMessages: Record<string, string> = {
  AccessDenied: "Google could not verify this email address.",
  OAuthAccountNotLinked:
    "This email is already linked to another sign-in method.",
  Configuration: "This sign-in method is not configured on this server yet.",
  EmailSignin: "The sign-in email could not be sent. Please try again.",
  Verification: "That email sign-in link is invalid or has expired.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const [session, params] = await Promise.all([auth(), searchParams]);
  if (session?.user) redirect("/dashboard");

  const googleConfigured = isGoogleOAuthConfigured();
  const emailConfigured = isEmailSignInConfigured();
  const callbackUrl = safeMfaCallback(params.callbackUrl);
  const { error } = params;
  const errorMessage = error
    ? (errorMessages[error] ?? "Sign-in could not be completed.")
    : null;

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden border-r border-border bg-card/40 p-12 lg:flex lg:flex-col">
        <BrandMark />
        <div className="my-auto max-w-lg">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/8 px-3 py-1 text-xs text-primary">
            <Sparkles className="size-3" />
            Your wealth, one clear view
          </span>
          <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-0.04em]">
            Every investment.
            <br />
            <span className="text-primary">Finally together.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">
            Track Binance, OKX, Schwab, and Firstrade holdings without
            spreadsheets or fragmented dashboards.
          </p>
        </div>
        <div className="flex gap-8 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-primary" />
            Read-only access
          </span>
          <span className="flex items-center gap-2">
            <LockKeyhole className="size-4 text-primary" />
            Encrypted credentials
          </span>
        </div>
      </section>
      <section className="flex items-center justify-center p-6 sm:p-10">
        <Card className="w-full max-w-md border-0 bg-card/80 shadow-2xl shadow-black/15 ring-border/80">
          <CardHeader className="space-y-2">
            <div className="mb-6 lg:hidden">
              <BrandMark />
            </div>
            <CardTitle className="text-2xl">Sign in to HODL</CardTitle>
            <CardDescription>
              Use a secure email link or your verified Google account. Your
              profile is created automatically the first time.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMessage && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-red-300"
              >
                {errorMessage}
              </p>
            )}
            <EmailSignInForm
              callbackUrl={callbackUrl}
              disabled={!emailConfigured}
            />
            <div className="relative py-1">
              <Separator />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-3 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                or continue with
              </span>
            </div>
            <form action={signInWithGoogle}>
              <input type="hidden" name="callbackUrl" value={callbackUrl} />
              <Button
                type="submit"
                variant="outline"
                className="h-11 w-full bg-background/50"
                disabled={!googleConfigured}
              >
                <GoogleMark className="size-4" />
                Continue with Google
              </Button>
            </form>
            <p className="text-center text-[11px] leading-5 text-muted-foreground">
              Email links are single-use. Google shares only your verified
              email, name, and profile image—never Gmail or Drive access.
            </p>
            {!emailConfigured && (
              <p className="rounded-lg border border-amber-400/20 bg-amber-400/8 p-3 text-center text-[11px] leading-5 text-amber-200">
                Email sign-in setup is required before email registration can
                begin.
              </p>
            )}
            {!googleConfigured && (
              <p className="rounded-lg border border-amber-400/20 bg-amber-400/8 p-3 text-center text-[11px] leading-5 text-amber-200">
                Google OAuth setup is required before registration can begin.
              </p>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
