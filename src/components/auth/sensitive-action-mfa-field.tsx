import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SensitiveActionState } from "@/modules/auth/sensitive-action-state";
import { useI18n } from "@/i18n/context";

interface SensitiveActionMfaFieldProps {
  id: string;
  required: boolean;
  state: SensitiveActionState;
}

export function SensitiveActionMfaField({
  id,
  required,
  state,
}: SensitiveActionMfaFieldProps) {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      {required ? (
        <div className="grid gap-2 text-left">
          <Label htmlFor={id}>{t("MFA or recovery code")}</Label>
          <Input
            id={id}
            name="mfaCode"
            type="text"
            autoComplete="one-time-code"
            autoCapitalize="none"
            spellCheck={false}
            required
            minLength={6}
            maxLength={40}
            aria-invalid={state.status === "error"}
            placeholder={t("Enter a new current code")}
          />
          <p className="text-[11px] leading-5 text-muted-foreground">
            {t(
              "Sensitive changes require a fresh code. A code already used during sign-in cannot be reused.",
            )}
          </p>
        </div>
      ) : null}
      {state.status === "error" ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-left text-xs text-rose-700 dark:text-rose-300"
        >
          {t(state.message)}
        </p>
      ) : null}
    </div>
  );
}
