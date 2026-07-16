"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { SensitiveActionMfaField } from "@/components/auth/sensitive-action-mfa-field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/context";
import { initialSensitiveActionState } from "@/modules/auth/sensitive-action-state";
import { deleteImportedBrokerData } from "@/modules/imports/delete-imported-data-actions";

interface DeleteImportedDataDialogProps {
  broker: "FIRSTRADE" | "SCHWAB";
  mfaRequired: boolean;
}

export function DeleteImportedDataDialog({
  broker,
  mfaRequired,
}: DeleteImportedDataDialogProps) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState(
    deleteImportedBrokerData,
    initialSensitiveActionState,
  );
  const brokerName = broker === "FIRSTRADE" ? "Firstrade" : "Schwab";

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="flex-1">
          <Trash2 className="size-3.5" />
          {t("Delete imported data")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("Delete {broker} imported data?", { broker: brokerName })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {broker === "FIRSTRADE"
              ? t(
                  "This permanently deletes all Firstrade accounts, holdings, transactions, portfolio history, and import records from HODL.",
                )
              : t(
                  "This permanently deletes CSV-imported Schwab accounts, holdings, transactions, portfolio history, and import records. Schwab OAuth authorization is kept.",
                )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form action={action} className="space-y-4">
          <SensitiveActionMfaField
            id={`${broker.toLowerCase()}-delete-imported-data-mfa`}
            required={mfaRequired}
            state={state}
          />
          <input type="hidden" name="broker" value={broker} />
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Keep imported data")}</AlertDialogCancel>
            <AlertDialogAction
              type="submit"
              variant="destructive"
              disabled={pending}
            >
              {pending ? t("Deleting…") : t("Delete data")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
