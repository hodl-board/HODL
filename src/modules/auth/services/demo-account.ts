export const DEMO_ACCOUNT_EMAIL = "demo@hodlboard.com";

export function isDemoAccountEnabled(env?: {
  APP_ENV?: string;
  DEMO_ACCOUNT_ENABLED?: string;
}): boolean {
  const source = env ?? (process.env as Record<string, string | undefined>);
  return source.APP_ENV === "test" && source.DEMO_ACCOUNT_ENABLED === "true";
}
