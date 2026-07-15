const ALLOWED_MFA_CALLBACKS = [
  "/dashboard",
  "/holdings",
  "/transactions",
  "/accounts",
  "/connections",
  "/settings",
  "/admin",
];

export function safeMfaCallback(value: unknown): string {
  if (typeof value !== "string") return "/dashboard";

  let candidate = value;
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    try {
      const callback = new URL(candidate);
      const application = new URL(
        process.env.AUTH_URL ?? "http://localhost:3000",
      );
      if (callback.origin !== application.origin) return "/dashboard";
      candidate = `${callback.pathname}${callback.search}${callback.hash}`;
    } catch {
      return "/dashboard";
    }
  }
  const path = candidate.split(/[?#]/, 1)[0];
  return ALLOWED_MFA_CALLBACKS.some(
    (allowed) => path === allowed || path?.startsWith(`${allowed}/`),
  )
    ? candidate
    : "/dashboard";
}
