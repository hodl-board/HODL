import "server-only";

export function isEmailSignInConfigured(): boolean {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();

  return Boolean(apiKey?.startsWith("re_") && from);
}
