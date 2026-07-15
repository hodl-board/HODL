import "server-only";

import { getServerEnv } from "@/lib/env";

export interface SchwabOAuthConfig {
  apiBaseUrl: string;
  callbackUrl: string;
  clientId: string;
  clientSecret: string;
}

export class SchwabOAuthConfigurationError extends Error {
  constructor() {
    super(
      "Schwab OAuth is not configured. Add SCHWAB_CLIENT_ID, SCHWAB_CLIENT_SECRET, and SCHWAB_CALLBACK_URL.",
    );
    this.name = "SchwabOAuthConfigurationError";
  }
}

export function isSchwabOAuthConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(
    env.SCHWAB_CLIENT_ID?.trim() &&
    env.SCHWAB_CLIENT_SECRET?.trim() &&
    env.SCHWAB_CALLBACK_URL?.trim(),
  );
}

export function getSchwabOAuthConfig(): SchwabOAuthConfig {
  const env = getServerEnv();
  if (!isSchwabOAuthConfigured()) {
    throw new SchwabOAuthConfigurationError();
  }

  return {
    apiBaseUrl: env.SCHWAB_API_BASE_URL,
    callbackUrl: env.SCHWAB_CALLBACK_URL!,
    clientId: env.SCHWAB_CLIENT_ID!,
    clientSecret: env.SCHWAB_CLIENT_SECRET!,
  };
}
