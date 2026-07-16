import { DEFAULT_THEME, THEME_COOKIE } from "@/theme/config";

export const themeInitializationScript = `(() => {
  try {
    const cookie = document.cookie
      .split("; ")
      .find((item) => item.startsWith("${THEME_COOKIE}="));
    const stored = cookie ? decodeURIComponent(cookie.split("=").slice(1).join("=")) : "${DEFAULT_THEME}";
    const preference = stored === "system" || stored === "light" || stored === "dark"
      ? stored
      : "${DEFAULT_THEME}";
    const dark = preference === "dark" ||
      (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.dataset.theme = preference;
    root.style.colorScheme = dark ? "dark" : "light";
  } catch {}
})();`;
