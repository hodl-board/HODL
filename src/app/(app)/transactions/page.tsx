import { Download } from "lucide-react";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getPortfolioData } from "@/modules/portfolio/data/portfolio-dal";

export default async function TransactionsPage() {
  const { transactions } = await getPortfolioData();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Transactions
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Buys, sells, income, transfers, and rewards.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled>
            <Download className="size-3.5" />
            Export coming soon
          </Button>
        </div>
      </div>
      <Card className="max-w-3xl border-0 bg-card/75 shadow-none">
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>
            Synchronized activity from your connected accounts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecentTransactions transactions={transactions} />
        </CardContent>
      </Card>
    </div>
  );
}
