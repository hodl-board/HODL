import { Info } from "lucide-react";
import { BinanceConnectionCard } from "@/components/connections/binance-connection-card";
import { getBinanceConnection } from "@/modules/portfolio/data/portfolio-dal";

export default async function ConnectionsPage() {
  const binance = await getBinanceConnection();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Broker connections
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Bring every account into one secure, read-only view.
        </p>
      </div>
      <div className="flex max-w-3xl items-start gap-2 rounded-lg border border-primary/15 bg-primary/5 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
        <p>
          HODL never requests trading or withdrawal permissions. Credentials are
          encrypted before they are stored and are never sent to the browser.
          Binance sync runs once after sign-in and every 15 minutes while this
          app is visible and online.
        </p>
      </div>
      <BinanceConnectionCard connection={binance} />
    </div>
  );
}
