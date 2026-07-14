"use server";

import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { isGoogleOAuthConfigured } from "@/modules/auth/services/google-oauth";

export async function signInWithGoogle(): Promise<void> {
  if (!isGoogleOAuthConfigured()) redirect("/login?error=Configuration");
  await signIn("google", { redirectTo: "/dashboard" });
}

export async function signOutCurrentUser(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
