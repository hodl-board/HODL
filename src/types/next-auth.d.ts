import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    loginSessionId: string;
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}
