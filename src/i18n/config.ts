export const locales = ["en", "zh-CN"] as const;

export type Locale = (typeof locales)[number];

export const localeLabels: Record<Locale, string> = {
  en: "English",
  "zh-CN": "简体中文",
};

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "hodl-locale";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && locales.includes(value as Locale);
}
