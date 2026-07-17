import "server-only";

import { cookies } from "next/headers";
import { getServerEnv } from "@/lib/env";
import {
  createLoginSessionPreferenceToken,
  readLoginSessionPreferenceToken,
} from "@/modules/auth/services/login-session-preference-token";
import { sessionMaxAgeForRemembered } from "@/modules/auth/services/session-duration";

const COOKIE_NAME = "hodl-session-preference";
const PREFERENCE_MAX_AGE_SECONDS = 20 * 60;

export async function rememberLoginSessionPreference(
  remember: boolean,
): Promise<void> {
  const expiresAt = Date.now() + PREFERENCE_MAX_AGE_SECONDS * 1000;
  const token = createLoginSessionPreferenceToken(
    { remember, expiresAt },
    getServerEnv().AUTH_SECRET,
  );
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: PREFERENCE_MAX_AGE_SECONDS,
  });
}

export async function consumeLoginSessionMaxAge(): Promise<number> {
  const cookieStore = await cookies();
  const remember = readLoginSessionPreferenceToken(
    cookieStore.get(COOKIE_NAME)?.value,
    getServerEnv().AUTH_SECRET,
  );
  cookieStore.delete(COOKIE_NAME);
  return sessionMaxAgeForRemembered(remember === true);
}
