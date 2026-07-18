import { useEffect, useLayoutEffect, useState } from "react";

export type AppearancePreference = "system" | "light" | "dark";

const storageKey = "hodl.appearance";

function savedPreference(): AppearancePreference {
  const saved = window.localStorage.getItem(storageKey);
  return saved === "light" || saved === "dark" ? saved : "system";
}

export function useAppearance() {
  const [preference, setPreference] =
    useState<AppearancePreference>(savedPreference);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const resolved =
    preference === "system" ? (systemDark ? "dark" : "light") : preference;

  useLayoutEffect(() => {
    window.localStorage.setItem(storageKey, preference);
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", resolved === "dark" ? "#000000" : "#f2f2f7");
  }, [preference, resolved]);

  return { preference, resolved, setPreference };
}
