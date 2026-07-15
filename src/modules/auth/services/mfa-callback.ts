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
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//")
  ) {
    return "/dashboard";
  }
  const path = value.split(/[?#]/, 1)[0];
  return ALLOWED_MFA_CALLBACKS.some(
    (allowed) => path === allowed || path?.startsWith(`${allowed}/`),
  )
    ? value
    : "/dashboard";
}
