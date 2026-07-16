import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, isLocale, localeLabels } from "@/i18n/config";
import { translate } from "@/i18n/translate";

describe("internationalization", () => {
  it("defaults to English", () => {
    expect(DEFAULT_LOCALE).toBe("en");
  });

  it("accepts only supported locales", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("zh-CN")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });

  it("keeps language names native in every interface language", () => {
    expect(localeLabels).toEqual({ en: "English", "zh-CN": "简体中文" });
  });

  it("translates Chinese messages and interpolates values", () => {
    expect(
      translate("zh-CN", "Page {page} of {totalPages}", {
        page: 2,
        totalPages: 8,
      }),
    ).toBe("第 2 页，共 8 页");
    expect(translate("zh-CN", "2 hours ago")).toBe("2 小时前");
    expect(
      translate(
        "zh-CN",
        "Binance connected: 4 holdings and 12 transactions synchronized.",
      ),
    ).toBe("Binance 已连接，已同步 4 项持仓和 12 条交易记录。");
  });

  it("keeps English source text and safely falls back for missing Chinese keys", () => {
    expect(translate("en", "Holdings")).toBe("Holdings");
    expect(translate("zh-CN", "A future message")).toBe("A future message");
  });
});
