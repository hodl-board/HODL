import { Building2, CircleDollarSign, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";

const accounts = [
  {
    name: "Binance Spot",
    broker: "Binance",
    type: "Crypto exchange",
    value: 27348,
    color: "bg-amber-400",
  },
  {
    name: "Schwab Brokerage",
    broker: "Schwab",
    type: "Individual brokerage",
    value: 32662.22,
    color: "bg-indigo-400",
  },
  {
    name: "Firstrade Individual",
    broker: "Firstrade",
    type: "Imported brokerage",
    value: 7408,
    color: "bg-sky-400",
  },
];

export default function AccountsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Accounts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Balances and positions grouped by account.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {accounts.map((account) => (
          <Card key={account.name} className="border-0 bg-card/75 shadow-none">
            <CardHeader>
              <div className="mb-4 flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-muted">
                  <Building2 className="size-4" />
                </span>
                <Button variant="ghost" size="icon" className="size-8">
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Account actions</span>
                </Button>
              </div>
              <CardTitle>{account.name}</CardTitle>
              <CardDescription>
                {account.broker} · {account.type}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-semibold tabular-nums">
                {formatCurrency(account.value)}
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                <span className={`size-1.5 rounded-full ${account.color}`} />
                Included in portfolio total
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="max-w-xl border-dashed bg-transparent">
        <CardContent className="flex items-center gap-4 py-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <CircleDollarSign className="size-4" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-medium">Add another account</p>
            <p className="text-xs text-muted-foreground">
              Connect a broker or create a manual account.
            </p>
          </div>
          <Button variant="outline" size="sm">
            Add account
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
