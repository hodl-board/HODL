"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireCurrentUserId } from "@/modules/auth/services/current-user";
import { buildSchwabAuthorizationUrl } from "@/modules/broker-connections/clients/schwab-oauth-client";
import {
  getSchwabOAuthConfig,
  isSchwabOAuthConfigured,
} from "@/modules/broker-connections/services/schwab-oauth-config";

export async function startSchwabOAuth(): Promise<void> {
  await requireCurrentUserId();
  if (!isSchwabOAuthConfigured()) {
    redirect("/connections?schwab=configuration");
  }

  const config = getSchwabOAuthConfig();
  const state = randomBytes(32).toString("base64url");
  const cookieStore = await cookies();
  cookieStore.set("hodl_schwab_oauth_state", state, {
    httpOnly: true,
    maxAge: 10 * 60,
    path: "/api/schwab/callback",
    sameSite: "lax",
    secure: config.callbackUrl.startsWith("https://"),
  });

  redirect(buildSchwabAuthorizationUrl(config, state));
}
