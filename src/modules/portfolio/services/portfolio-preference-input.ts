import { z } from "zod";

const portfolioPreferenceSchema = z.object({
  baseCurrency: z.enum(["USD", "HKD", "CNY", "USDT"]),
  hideSmallBalances: z
    .enum(["true", "false"])
    .transform((value) => value === "true"),
});

export function parsePortfolioPreferenceFormData(formData: FormData) {
  return portfolioPreferenceSchema.parse({
    baseCurrency: formData.get("baseCurrency"),
    hideSmallBalances: formData.get("hideSmallBalances"),
  });
}
