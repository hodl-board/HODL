import { Download, Plus } from "lucide-react";
import { RecentTransactions } from "@/components/dashboard/recent-transactions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { recentTransactions } from "@/modules/portfolio/data/mock-portfolio";

export default function TransactionsPage() {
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
          <Button variant="outline" size="sm">
            <Download className="size-3.5" />
            Export
          </Button>
          <Button size="sm">
            <Plus className="size-3.5" />
            Add transaction
          </Button>
        </div>
      </div>
      <Card className="max-w-3xl border-0 bg-card/75 shadow-none">
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>
            Seeded transactions from all three platforms
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RecentTransactions transactions={recentTransactions} />
        </CardContent>
      </Card>
    </div>
  );
}
