import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, isThemePreference, resolveTheme } from "@/theme/config";

describe("theme preferences", () => {
  it("starts in dark mode by default while retaining system mode", () => {
    expect(DEFAULT_THEME).toBe("dark");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("keeps explicit light and dark choices", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("accepts only supported preferences", () => {
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference("sepia")).toBe(false);
  });
});
