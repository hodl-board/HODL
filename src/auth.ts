import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { AdapterUser } from "@auth/core/adapters";
import { getDb, getLazyDb } from "@/lib/db";
import { sendWelcomeEmail } from "@/modules/email/services/welcome-email";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(getLazyDb()),
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    Google({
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
          email: profile.email,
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
  ],
  callbacks: {
    async signIn({ account, profile }) {
      return (
        account?.provider === "google" &&
        profile?.email_verified === true &&
        typeof profile.email === "string"
      );
    },
    authorized({ auth: session, request }) {
      const isApplicationRoute = [
        "/dashboard",
        "/holdings",
        "/transactions",
        "/accounts",
        "/connections",
        "/settings",
        "/mfa",
      ].some((path) => request.nextUrl.pathname.startsWith(path));
      return isApplicationRoute ? Boolean(session?.user) : true;
    },
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      session.loginSessionId = String(token.jti ?? token.iat ?? token.sub);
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
          metadata: { provider: "google" },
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
