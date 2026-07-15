import { Download } from "lucide-react";
import { HoldingsTable } from "@/components/holdings/holdings-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getPortfolioData } from "@/modules/portfolio/data/portfolio-dal";

export default async function HoldingsPage() {
  const { holdings } = await getPortfolioData();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Holdings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every position, across every connected account.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled>
            <Download className="size-3.5" />
            Export coming soon
          </Button>
        </div>
      </div>
      <Card className="border-0 bg-card/75 py-0 shadow-none">
        <CardContent className="px-0">
          <HoldingsTable holdings={holdings} />
        </CardContent>
      </Card>
    </div>
  );
}
