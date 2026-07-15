import "server-only";

import { z } from "zod";
import { withApiRequestLog } from "@/modules/api-logs/api-request-logger";
import type { SchwabCredentials } from "@/modules/broker-connections/services/schwab-credentials";
import type { SchwabOAuthConfig } from "@/modules/broker-connections/services/schwab-oauth-config";

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  token_type: z.string().min(1),
  expires_in: z.coerce.number().int().positive(),
  scope: z.string().optional(),
});

export class SchwabOAuthError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "SchwabOAuthError";
  }
}

export function buildSchwabAuthorizationUrl(
  config: SchwabOAuthConfig,
  state: string,
): string {
  const url = new URL("/v1/oauth/authorize", config.apiBaseUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.callbackUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);
  return url.toString();
}

async function requestTokens(
  config: SchwabOAuthConfig,
  values: Record<string, string>,
  existingRefreshToken?: string,
  userId?: string,
): Promise<SchwabCredentials> {
  return withApiRequestLog(
    {
      provider: "SCHWAB",
      operation: "/v1/oauth/token",
      method: "POST",
      userId,
      metadata: {
        grantType:
          values.grant_type === "refresh_token" ? "refresh_token" : "code",
      },
    },
    async () => {
      const authorization = Buffer.from(
        `${config.clientId}:${config.clientSecret}`,
        "utf8",
      ).toString("base64");
      const response = await fetch(
        new URL("/v1/oauth/token", config.apiBaseUrl),
        {
          method: "POST",
          cache: "no-store",
          headers: {
            Authorization: `Basic ${authorization}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams(values),
          signal: AbortSignal.timeout(15_000),
        },
      );
      const payload = (await response.json().catch(() => null)) as unknown;
      if (!response.ok) {
        const error = payload as {
          error?: string;
          error_description?: string;
        } | null;
        throw new SchwabOAuthError(
          error?.error_description || error?.error || "Schwab OAuth failed.",
          response.status,
        );
      }

      const parsed = tokenResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new SchwabOAuthError(
          "Schwab returned an invalid token response.",
        );
      }
      const refreshToken = parsed.data.refresh_token || existingRefreshToken;
      if (!refreshToken) {
        throw new SchwabOAuthError("Schwab did not return a refresh token.");
      }

      const issuedAt = Date.now();
      return {
        accessToken: parsed.data.access_token,
        refreshToken,
        tokenType: parsed.data.token_type,
        scope: parsed.data.scope,
        issuedAt,
        expiresAt: issuedAt + parsed.data.expires_in * 1000,
      };
    },
  );
}

export function exchangeSchwabAuthorizationCode(
  config: SchwabOAuthConfig,
  code: string,
  userId?: string,
): Promise<SchwabCredentials> {
  return requestTokens(
    config,
    {
      grant_type: "authorization_code",
      code,
      redirect_uri: config.callbackUrl,
    },
    undefined,
    userId,
  );
}

export function refreshSchwabCredentials(
  config: SchwabOAuthConfig,
  refreshToken: string,
  userId?: string,
): Promise<SchwabCredentials> {
  return requestTokens(
    config,
    {
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    },
    refreshToken,
    userId,
  );
}
