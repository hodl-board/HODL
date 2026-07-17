import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    loginSessionId: string;
    sessionMaxAgeSeconds: number;
    user: {
      id: string;
    } & DefaultSession["user"];
  }

  interface User {
    sessionMaxAgeSeconds?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    loginSessionId?: string;
    sessionMaxAgeSeconds?: number;
  }
}
