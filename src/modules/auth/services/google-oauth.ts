import "server-only";

export function isGoogleOAuthConfigured(): boolean {
  const clientId = process.env.AUTH_GOOGLE_ID?.trim();
  const clientSecret = process.env.AUTH_GOOGLE_SECRET?.trim();

  return Boolean(
    clientId &&
    clientSecret &&
    !clientId.startsWith("your-") &&
    !clientSecret.startsWith("your-"),
  );
}
