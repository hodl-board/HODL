import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/i18n/context";
import { getLocale } from "@/i18n/server";
import { ThemeProvider } from "@/theme/context";
import { themeInitializationScript } from "@/theme/script";
import { getThemePreference } from "@/theme/server";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "HODL — Portfolio command center",
    template: "%s — HODL",
  },
  description:
    "A secure, read-only portfolio dashboard for Binance, OKX, Coinbase, Schwab, and Firstrade.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, theme] = await Promise.all([
    getLocale(),
    getThemePreference(),
  ]);
  return (
    <html
      lang={locale}
      data-theme={theme}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${theme === "dark" ? "dark " : ""}h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <ThemeProvider initialTheme={theme}>
          <I18nProvider locale={locale}>
            <TooltipProvider>{children}</TooltipProvider>
          </I18nProvider>
        </ThemeProvider>
        <Script id="hodl-theme" strategy="beforeInteractive">
          {themeInitializationScript}
        </Script>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
