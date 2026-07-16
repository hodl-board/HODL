export const themes = ["system", "light", "dark"] as const;

export type ThemePreference = (typeof themes)[number];
export type ResolvedTheme = Exclude<ThemePreference, "system">;

export const DEFAULT_THEME: ThemePreference = "dark";
export const THEME_COOKIE = "hodl-theme";

export function isThemePreference(value: unknown): value is ThemePreference {
  return themes.includes(value as ThemePreference);
}

export function resolveTheme(
  preference: ThemePreference,
  systemDark: boolean,
): ResolvedTheme {
  if (preference === "system") return systemDark ? "dark" : "light";
  return preference;
}
