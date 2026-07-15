import { describe, expect, it } from "vitest";
import { parsePortfolioPreferenceFormData } from "./portfolio-preference-input";

describe("portfolio preference form input", () => {
  it("parses currency and enabled small-balance filtering together", () => {
    const formData = new FormData();
    formData.set("baseCurrency", "HKD");
    formData.set("hideSmallBalances", "true");

    expect(parsePortfolioPreferenceFormData(formData)).toEqual({
      baseCurrency: "HKD",
      hideSmallBalances: true,
    });
  });

  it("parses currency and disabled small-balance filtering together", () => {
    const formData = new FormData();
    formData.set("baseCurrency", "CNY");
    formData.set("hideSmallBalances", "false");

    expect(parsePortfolioPreferenceFormData(formData)).toEqual({
      baseCurrency: "CNY",
      hideSmallBalances: false,
    });
  });

  it("rejects a missing companion preference instead of overwriting it", () => {
    const formData = new FormData();
    formData.set("baseCurrency", "USD");

    expect(() => parsePortfolioPreferenceFormData(formData)).toThrow();
  });
});
