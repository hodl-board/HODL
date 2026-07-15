"use client";

import { useActionState, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { initialPortfolioPreferenceActionState } from "@/modules/portfolio/portfolio-preference-action-state";
import { updatePortfolioPreferencesAction } from "@/modules/portfolio/preferences-actions";

export function AssetVisibilitySettings({
  hideSmallBalances,
}: {
  hideSmallBalances: boolean;
}) {
  const [enabled, setEnabled] = useState(hideSmallBalances);
  const [state, action, pending] = useActionState(
    updatePortfolioPreferencesAction,
    initialPortfolioPreferenceActionState,
  );

  return (
    <form action={action} className="space-y-3 rounded-lg border p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <label htmlFor="hide-small-balances" className="text-sm font-medium">
            Hide balances below $1
          </label>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            Hide small positions across portfolio views. Imported holdings and
            transactions are not deleted.
          </p>
        </div>
        <Switch
          id="hide-small-balances"
          name="hideSmallBalances"
          checked={enabled}
          onCheckedChange={setEnabled}
          aria-describedby="hide-small-balances-status"
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <p
          id="hide-small-balances-status"
          aria-live="polite"
          className={
            state.status === "error"
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground"
          }
        >
          {state.message || "Negative-value positions are always hidden."}
        </p>
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? <LoaderCircle className="size-3.5 animate-spin" /> : null}
          Save
        </Button>
      </div>
    </form>
  );
}
