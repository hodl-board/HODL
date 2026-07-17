import NextAuth from "next-auth";
import { CredentialsSignin } from "next-auth";
import { decode as decodeJwt, encode as encodeJwt } from "next-auth/jwt";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { AdapterUser } from "@auth/core/adapters";
import { getDb, getLazyDb } from "@/lib/db";
import { resolveLoginSessionId } from "@/modules/auth/services/login-session-id";
import {
  DEMO_ACCOUNT_EMAIL,
  isDemoAccountEnabled,
} from "@/modules/auth/services/demo-account";
import { sendEmailSignInLink } from "@/modules/email/services/email-sign-in-link";
import { sendWelcomeEmail } from "@/modules/email/services/welcome-email";
import { authenticatePasswordCredentials } from "@/modules/auth/services/password-authentication";
import { PasswordSignInRateLimitError } from "@/modules/auth/services/password-sign-in-rate-limit";
import { consumeLoginSessionMaxAge } from "@/modules/auth/services/login-session-preference";
import {
  normalizeSessionMaxAge,
  REMEMBERED_SESSION_MAX_AGE_SECONDS,
} from "@/modules/auth/services/session-duration";

class PasswordRateLimitedError extends CredentialsSignin {
  code = "rate_limited";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(getLazyDb()),
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: REMEMBERED_SESSION_MAX_AGE_SECONDS,
  },
  jwt: {
    async encode(params) {
      return encodeJwt({
        ...params,
        maxAge: normalizeSessionMaxAge(params.token?.sessionMaxAgeSeconds),
      });
    },
    decode: decodeJwt,
  },
  pages: {
    signIn: "/login",
    error: "/login",
    verifyRequest: "/verify-email",
  },
  providers: [
    Google({
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
          prompt: "select_account",
          response_type: "code",
          scope: "openid email profile",
        },
      },
      profile(profile): AdapterUser {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email.trim().toLowerCase(),
          image: profile.picture,
          emailVerified: profile.email_verified ? new Date() : null,
        };
      },
      // Google is only used for identity. Provider access, refresh and ID
      // tokens are deliberately not persisted because HODL does not need them.
      account() {
        return {};
      },
    }),
    Resend({
      apiKey: process.env.RESEND_API_KEY ?? "",
      from: process.env.RESEND_FROM_EMAIL ?? "HODL <no-reply@hodlboard.com>",
      maxAge: 15 * 60,
      async sendVerificationRequest({ identifier, url, token, request }) {
        await sendEmailSignInLink({
          email: identifier,
          signInUrl: url,
          token,
          request,
        });
      },
    }),
    Credentials({
      id: "password",
      name: "Email and password",
      credentials: {
        email: { type: "email" },
        password: { type: "password" },
        remember: { type: "text" },
      },
      async authorize(credentials, request) {
        try {
          return await authenticatePasswordCredentials(credentials, request);
        } catch (error) {
          if (error instanceof PasswordSignInRateLimitError) {
            throw new PasswordRateLimitedError();
          }
          throw error;
        }
      },
    }),
    ...(isDemoAccountEnabled()
      ? [
          Credentials({
            id: "demo",
            name: "Demo account",
            credentials: {},
            async authorize() {
              return getDb().user.findUnique({
                where: { email: DEMO_ACCOUNT_EMAIL },
              });
            },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ account, profile, user }) {
      if (account?.provider === "google") {
        return (
          profile?.email_verified === true && typeof profile.email === "string"
        );
      }
      if (account?.provider === "demo") {
        return isDemoAccountEnabled();
      }
      if (account?.provider === "resend") {
        if (!user.email) return false;
        return Boolean(
          await getDb().user.findUnique({
            where: { email: user.email.trim().toLowerCase() },
            select: { id: true },
          }),
        );
      }
      return account?.provider === "password";
    },
    authorized({ auth: session, request }) {
      const isApplicationRoute = [
        "/dashboard",
        "/holdings",
        "/transactions",
        "/accounts",
        "/connections",
        "/settings",
        "/admin",
        "/mfa",
      ].some((path) => request.nextUrl.pathname.startsWith(path));
      return isApplicationRoute ? Boolean(session?.user) : true;
    },
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      if (user?.id) {
        const preferredSessionMaxAge = await consumeLoginSessionMaxAge();
        token.sessionMaxAgeSeconds = normalizeSessionMaxAge(
          user.sessionMaxAgeSeconds ?? preferredSessionMaxAge,
        );
      } else {
        token.sessionMaxAgeSeconds = normalizeSessionMaxAge(
          token.sessionMaxAgeSeconds,
        );
      }
      token.loginSessionId = resolveLoginSessionId({
        current: token.loginSessionId,
        isNewSignIn: Boolean(user?.id),
        issuedAt: token.iat,
        subject: token.sub,
      });
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      session.loginSessionId = resolveLoginSessionId({
        current: token.loginSessionId,
        issuedAt: token.iat,
        subject: token.sub,
      });
      session.sessionMaxAgeSeconds = normalizeSessionMaxAge(
        token.sessionMaxAgeSeconds,
      );
      return session;
    },
  },
  events: {
    async createUser({ user }) {
      if (!user.id) return;

      await getDb().auditLog.create({
        data: {
          userId: user.id,
          action: "USER_REGISTERED",
          entityType: "User",
          entityId: user.id,
          metadata: { source: "verified_identity" },
        },
      });

      if (user.email) {
        try {
          await sendWelcomeEmail({
            userId: user.id,
            email: user.email,
            name: user.name,
          });
        } catch (error) {
          console.error("Welcome email could not be sent", {
            userId: user.id,
            error: error instanceof Error ? error.message : "Unknown error",
          });
        }
      }
    },
  },
});
