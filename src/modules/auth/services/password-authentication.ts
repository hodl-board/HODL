import "server-only";

import { getDb } from "@/lib/db";
import { verifyPassword } from "@/modules/auth/services/password-hash";
import { passwordSignInSchema } from "@/modules/auth/services/password-policy";
import {
  beginPasswordSignInAttempt,
  completeSuccessfulPasswordSignIn,
} from "@/modules/auth/services/password-sign-in-rate-limit";
import { sessionMaxAgeForRemembered } from "@/modules/auth/services/session-duration";

const DUMMY_PASSWORD_HASH =
  "scrypt$16384$8$1$aG9kbC1wYXNzd29yZC1kdW1teS1zYWx0$ITY22IVFGWrMSRUbsE4WNOFjAuhwkI-Teitcdign7Jn1nW0Wg7jOExNxIEoeI1d0cNAEJU2sDxvmsrNO1kXsEA";

export interface PasswordAuthenticatedIdentity {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  sessionMaxAgeSeconds: number;
}

export async function authenticatePasswordCredentials(
  credentials: Partial<Record<"email" | "password" | "remember", unknown>>,
  request: Request,
): Promise<PasswordAuthenticatedIdentity | null> {
  const parsed = passwordSignInSchema.safeParse({
    email: credentials.email,
    password: credentials.password,
    remember: credentials.remember === true || credentials.remember === "true",
  });
  if (!parsed.success) return null;

  const attempt = await beginPasswordSignInAttempt(parsed.data.email, request);
  const user = await getDb().user.findUnique({
    where: { email: parsed.data.email },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      image: true,
      passwordHash: true,
    },
  });
  const passwordMatches = await verifyPassword(
    parsed.data.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );
  const valid = Boolean(
    user?.emailVerified && user.passwordHash && passwordMatches,
  );
  if (!valid || !user) return null;
  await completeSuccessfulPasswordSignIn(attempt);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    sessionMaxAgeSeconds: sessionMaxAgeForRemembered(parsed.data.remember),
  };
}
