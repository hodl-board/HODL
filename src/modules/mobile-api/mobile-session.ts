import "server-only";

import { createHash, randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const MFA_TICKET_TTL_SECONDS = 5 * 60;
const ISSUER = "hodl";
const MOBILE_AUDIENCE = "hodl-mobile";

interface AccessClaims extends jwt.JwtPayload {
  sub: string;
  sid: string;
  purpose: "mobile_access";
}

interface MfaClaims extends jwt.JwtPayload {
  sub: string;
  purpose: "mobile_mfa";
  sessionMaxAgeSeconds: number;
  deviceName?: string;
  platform: string;
}

export interface MobileIdentity {
  userId: string;
  sessionId: string;
}

export interface MobileTokenPair {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

function secret() {
  return getServerEnv().AUTH_SECRET;
}

function refreshTokenHash(token: string) {
  return createHash("sha256").update(token, "utf8").digest("base64url");
}

function opaqueRefreshToken() {
  return randomBytes(48).toString("base64url");
}

function accessToken(userId: string, sessionId: string) {
  return jwt.sign({ purpose: "mobile_access", sid: sessionId }, secret(), {
    algorithm: "HS256",
    audience: MOBILE_AUDIENCE,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    issuer: ISSUER,
    subject: userId,
  });
}

function verifyJwt<T extends jwt.JwtPayload>(token: string): T {
  const claims = jwt.verify(token, secret(), {
    algorithms: ["HS256"],
    audience: MOBILE_AUDIENCE,
    issuer: ISSUER,
  });
  if (typeof claims === "string") throw new Error("INVALID_TOKEN");
  return claims as T;
}

export function createMobileMfaTicket(input: {
  userId: string;
  sessionMaxAgeSeconds: number;
  deviceName?: string;
  platform?: string;
}) {
  return jwt.sign(
    {
      purpose: "mobile_mfa",
      sessionMaxAgeSeconds: input.sessionMaxAgeSeconds,
      deviceName: input.deviceName,
      platform: input.platform ?? "ios",
    },
    secret(),
    {
      algorithm: "HS256",
      audience: MOBILE_AUDIENCE,
      expiresIn: MFA_TICKET_TTL_SECONDS,
      issuer: ISSUER,
      subject: input.userId,
    },
  );
}

export function verifyMobileMfaTicket(ticket: string): MfaClaims {
  const claims = verifyJwt<MfaClaims>(ticket);
  if (
    claims.purpose !== "mobile_mfa" ||
    !claims.sub ||
    !Number.isFinite(claims.sessionMaxAgeSeconds)
  ) {
    throw new Error("INVALID_MFA_TICKET");
  }
  return claims;
}

export async function createMobileSession(input: {
  userId: string;
  sessionMaxAgeSeconds: number;
  deviceName?: string;
  platform?: string;
}): Promise<MobileTokenPair> {
  const refreshToken = opaqueRefreshToken();
  const expiresAt = new Date(Date.now() + input.sessionMaxAgeSeconds * 1000);
  const session = await getDb().mobileSession.create({
    data: {
      userId: input.userId,
      refreshTokenHash: refreshTokenHash(refreshToken),
      deviceName: input.deviceName?.trim().slice(0, 120) || null,
      platform: input.platform?.trim().slice(0, 30) || "ios",
      expiresAt,
    },
    select: { id: true },
  });
  await getDb().auditLog.create({
    data: {
      userId: input.userId,
      action: "MOBILE_SESSION_CREATED",
      entityType: "MobileSession",
      entityId: session.id,
      metadata: { platform: input.platform ?? "ios" },
    },
  });
  return {
    accessToken: accessToken(input.userId, session.id),
    accessTokenExpiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshToken,
    refreshTokenExpiresAt: expiresAt.toISOString(),
  };
}

export async function authenticateMobileAccessToken(
  token: string,
): Promise<MobileIdentity | null> {
  try {
    const claims = verifyJwt<AccessClaims>(token);
    if (claims.purpose !== "mobile_access" || !claims.sub || !claims.sid) {
      return null;
    }
    const session = await getDb().mobileSession.findFirst({
      where: {
        id: claims.sid,
        userId: claims.sub,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true, userId: true },
    });
    return session ? { userId: session.userId, sessionId: session.id } : null;
  } catch {
    return null;
  }
}

export async function rotateMobileRefreshToken(
  currentToken: string,
): Promise<MobileTokenPair | null> {
  const currentHash = refreshTokenHash(currentToken);
  const session = await getDb().mobileSession.findUnique({
    where: { refreshTokenHash: currentHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      revokedAt: true,
    },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    return null;
  }

  const nextToken = opaqueRefreshToken();
  const rotated = await getDb().mobileSession.updateMany({
    where: {
      id: session.id,
      refreshTokenHash: currentHash,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: {
      refreshTokenHash: refreshTokenHash(nextToken),
      lastUsedAt: new Date(),
    },
  });
  if (rotated.count !== 1) return null;

  return {
    accessToken: accessToken(session.userId, session.id),
    accessTokenExpiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshToken: nextToken,
    refreshTokenExpiresAt: session.expiresAt.toISOString(),
  };
}

export async function revokeMobileSession(
  identity: MobileIdentity,
): Promise<void> {
  await getDb().mobileSession.updateMany({
    where: {
      id: identity.sessionId,
      userId: identity.userId,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
}
