import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { exchangeSchwabAuthorizationCode } from "@/modules/broker-connections/clients/schwab-oauth-client";
import { sealSchwabCredentials } from "@/modules/broker-connections/services/schwab-credentials";
import { getSchwabOAuthConfig } from "@/modules/broker-connections/services/schwab-oauth-config";

function redirectToConnections(request: NextRequest, status: string) {
  return NextResponse.redirect(
    new URL(`/connections?schwab=${encodeURIComponent(status)}`, request.url),
  );
}

function matchesState(received: string, expected: string): boolean {
  const receivedBuffer = Buffer.from(received, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return (
    receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer)
  );
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(
      new URL("/login?callbackUrl=/connections", request.url),
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("hodl_schwab_oauth_state")?.value;
  cookieStore.delete("hodl_schwab_oauth_state");

  const error = request.nextUrl.searchParams.get("error");
  if (error) return redirectToConnections(request, "denied");

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (
    !code ||
    !state ||
    !expectedState ||
    !matchesState(state, expectedState)
  ) {
    return redirectToConnections(request, "invalid_state");
  }

  try {
    const credentials = await exchangeSchwabAuthorizationCode(
      getSchwabOAuthConfig(),
      code,
      session.user.id,
    );
    const connection = await getDb().brokerConnection.upsert({
      where: {
        userId_broker_displayName: {
          userId: session.user.id,
          broker: "SCHWAB",
          displayName: "Charles Schwab",
        },
      },
      create: {
        userId: session.user.id,
        broker: "SCHWAB",
        displayName: "Charles Schwab",
        status: "PENDING",
        encryptedCredentials: sealSchwabCredentials(credentials),
        tokenExpiresAt: new Date(credentials.expiresAt),
        permissions: { read: true, trade: false },
      },
      update: {
        status: "PENDING",
        encryptedCredentials: sealSchwabCredentials(credentials),
        tokenExpiresAt: new Date(credentials.expiresAt),
        permissions: { read: true, trade: false },
        lastError: null,
      },
    });
    await getDb().auditLog.create({
      data: {
        userId: session.user.id,
        action: "SCHWAB_OAUTH_CONNECTED",
        entityType: "BrokerConnection",
        entityId: connection.id,
        metadata: { encrypted: true },
      },
    });
    return redirectToConnections(request, "authorized");
  } catch {
    return redirectToConnections(request, "token_error");
  }
}
