"use client";

import { useActionState, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { initialPortfolioPreferenceActionState } from "@/modules/portfolio/portfolio-preference-action-state";
import { updatePortfolioPreferencesAction } from "@/modules/portfolio/preferences-actions";
import type { SupportedCurrency } from "@/modules/portfolio/types";

export function PortfolioPreferencesForm({
  baseCurrency,
  hideSmallBalances,
}: {
  baseCurrency: SupportedCurrency;
  hideSmallBalances: boolean;
}) {
  const [currency, setCurrency] = useState(baseCurrency);
  const [hideSmall, setHideSmall] = useState(hideSmallBalances);
  const [state, action, pending] = useActionState(
    updatePortfolioPreferencesAction,
    initialPortfolioPreferenceActionState,
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-2">
        <Label htmlFor="base-currency">Base currency</Label>
        <Select
          value={currency}
          onValueChange={(value) => setCurrency(value as SupportedCurrency)}
        >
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
          Portfolio values use the latest available reference rate. Rates are
          refreshed hourly; USDT is valued at 1 USD.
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
          Buys include fees in cost basis; sell fees reduce realized proceeds.
        </p>
      </div>
      <div className="space-y-3 rounded-lg border p-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="hide-small-balances">Hide balances below $1</Label>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              Hide small positions across portfolio views. Imported holdings and
              transactions are not deleted.
            </p>
          </div>
          <Switch
            id="hide-small-balances"
            checked={hideSmall}
            onCheckedChange={setHideSmall}
            aria-describedby="portfolio-preference-status"
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 border-t pt-4">
        <p
          id="portfolio-preference-status"
          aria-live="polite"
          className={
            state.status === "error"
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground"
          }
        >
          {state.message || "Negative-value positions are always hidden."}
        </p>
        <form action={action}>
          <input type="hidden" name="baseCurrency" value={currency} />
          <input
            type="hidden"
            name="hideSmallBalances"
            value={hideSmall ? "true" : "false"}
          />
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? (
              <LoaderCircle className="size-3.5 animate-spin" />
            ) : null}
            Save changes
          </Button>
        </form>
      </div>
    </div>
  );
}
