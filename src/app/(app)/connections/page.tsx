import { Info } from "lucide-react";
import { ConnectionCard } from "@/components/connections/connection-card";
import { connectionSummaries } from "@/modules/portfolio/data/mock-portfolio";

export default function ConnectionsPage() {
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
        </p>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        {connectionSummaries.map((connection) => (
          <ConnectionCard key={connection.broker} connection={connection} />
        ))}
      </div>
    </div>
  );
}
