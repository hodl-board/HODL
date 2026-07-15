export const ADMIN_PAGE_SIZE = 20;

export function parseAdminPage(value: unknown): number {
  if (typeof value !== "string") return 1;
  const page = Number.parseInt(value, 10);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function parseAdminSearch(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

export function parseApiLogStatus(value: unknown): "all" | "error" | "success" {
  return value === "error" || value === "success" ? value : "all";
}

export function parseApiLogProvider(value: unknown): string {
  return typeof value === "string"
    ? value.trim().toUpperCase().slice(0, 40)
    : "";
}
