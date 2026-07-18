import "server-only";

import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";

export type MobileSocialProvider = "google" | "apple";

const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const appleKeys = createRemoteJWKSet(
  new URL("https://appleid.apple.com/auth/keys"),
);

function verifiedEmail(
  payload: JWTPayload,
): payload is JWTPayload & { email: string } {
  return (
    typeof payload.email === "string" &&
    (payload.email_verified === true || payload.email_verified === "true")
  );
}

async function verifiedClaims(provider: MobileSocialProvider, idToken: string) {
  const env = getServerEnv();
  if (provider === "google") {
    if (!env.AUTH_GOOGLE_ID || !env.GOOGLE_IOS_CLIENT_ID) {
      throw new Error("SOCIAL_PROVIDER_NOT_CONFIGURED");
    }
    const { payload } = await jwtVerify(idToken, googleKeys, {
      // Google Sign-In on iOS can issue the ID token to either the iOS client
      // or the configured server client. Both IDs are owned by this app and
      // are explicitly configured, so accept either valid audience.
      audience: [env.AUTH_GOOGLE_ID, env.GOOGLE_IOS_CLIENT_ID],
      issuer: ["accounts.google.com", "https://accounts.google.com"],
      clockTolerance: 5,
    });
    return payload;
  }

  if (env.APPLE_SIGN_IN_ENABLED !== "true") {
    throw new Error("SOCIAL_PROVIDER_NOT_CONFIGURED");
  }
  const { payload } = await jwtVerify(idToken, appleKeys, {
    audience: env.APPLE_CLIENT_ID,
    issuer: "https://appleid.apple.com",
    clockTolerance: 5,
  });
  return payload;
}

export function mobileSocialProviderConfiguration() {
  const env = getServerEnv();
  return {
    google: {
      enabled: Boolean(env.AUTH_GOOGLE_ID && env.GOOGLE_IOS_CLIENT_ID),
      iosClientId: env.GOOGLE_IOS_CLIENT_ID ?? null,
      serverClientId: env.AUTH_GOOGLE_ID ?? null,
    },
    apple: {
      enabled: env.APPLE_SIGN_IN_ENABLED === "true",
      clientId: env.APPLE_CLIENT_ID,
    },
  };
}

export async function authenticateMobileSocialIdentity(input: {
  provider: MobileSocialProvider;
  idToken: string;
  name?: string;
}) {
  const payload = await verifiedClaims(input.provider, input.idToken);
  if (!payload.sub) throw new Error("INVALID_SOCIAL_IDENTITY");

  const db = getDb();
  const existingIdentity = await db.account.findUnique({
    where: {
      provider_providerAccountId: {
        provider: input.provider,
        providerAccountId: payload.sub,
      },
    },
    select: { user: true },
  });
  if (existingIdentity) return existingIdentity.user;

  if (!verifiedEmail(payload)) throw new Error("SOCIAL_EMAIL_NOT_VERIFIED");
  const email = payload.email!.trim().toLowerCase();
  const displayName =
    input.name?.trim().slice(0, 120) ||
    (typeof payload.name === "string" ? payload.name.slice(0, 120) : null);
  const image =
    typeof payload.picture === "string"
      ? payload.picture.slice(0, 2_000)
      : null;

  return db.$transaction(async (transaction) => {
    const matchedUser = await transaction.user.findUnique({
      where: { email },
    });
    const user = matchedUser
      ? await transaction.user.update({
          where: { id: matchedUser.id },
          data: {
            emailVerified: matchedUser.emailVerified ?? new Date(),
            name: matchedUser.name ?? displayName,
            image: matchedUser.image ?? image,
          },
        })
      : await transaction.user.create({
          data: {
            email,
            emailVerified: new Date(),
            name: displayName,
            image,
          },
        });

    await transaction.account.create({
      data: {
        userId: user.id,
        type: "oidc",
        provider: input.provider,
        providerAccountId: payload.sub!,
      },
    });
    await transaction.auditLog.create({
      data: {
        userId: user.id,
        action: matchedUser ? "SOCIAL_IDENTITY_LINKED" : "USER_REGISTERED",
        entityType: "Account",
        entityId: `${input.provider}:${payload.sub}`,
        metadata: { source: input.provider, platform: "ios" },
      },
    });
    return user;
  });
}
