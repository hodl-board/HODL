import "server-only";

import { NextResponse } from "next/server";
import { authenticateMobileAccessToken } from "@/modules/mobile-api/mobile-session";

function allowedOrigins() {
  const configured = (process.env.MOBILE_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return new Set(["capacitor://localhost", ...configured]);
}

function corsHeaders(request: Request) {
  const origin = request.headers.get("origin");
  const headers = new Headers({
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  });
  if (origin && allowedOrigins().has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

export function mobileJson(
  request: Request,
  body: unknown,
  init: { status?: number; headers?: HeadersInit } = {},
) {
  const headers = corsHeaders(request);
  if (init.headers) {
    new Headers(init.headers).forEach((value, key) => headers.set(key, value));
  }
  return NextResponse.json(body, { status: init.status, headers });
}

export function mobileOptions(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && !allowedOrigins().has(origin)) {
    return mobileJson(
      request,
      { error: "ORIGIN_NOT_ALLOWED" },
      { status: 403 },
    );
  }
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function requireMobileIdentity(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  return authenticateMobileAccessToken(authorization.slice(7));
}

export function invalidMobileOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return Boolean(origin && !allowedOrigins().has(origin));
}
