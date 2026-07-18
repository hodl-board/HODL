import { Buffer } from "node:buffer";
import { z } from "zod";

const encryptionKeySchema = z
  .string()
  .refine(
    (value) =>
      /^[A-Za-z0-9+/]{43}=$/.test(value) &&
      Buffer.from(value, "base64").length === 32,
    {
      message:
        "ENCRYPTION_KEY must be a Base64-encoded 32-byte key (generate one with: openssl rand -base64 32)",
    },
  );

const optionalEnvValue = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    schema.optional(),
  );

export const serverEnvSchema = z.object({
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  DEMO_ACCOUNT_ENABLED: z.enum(["true", "false"]).default("false"),
  DATABASE_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32),
  AUTH_URL: z.string().url().optional(),
  AUTH_GOOGLE_ID: z.string().min(1).optional(),
  AUTH_GOOGLE_SECRET: z.string().min(1).optional(),
  GOOGLE_IOS_CLIENT_ID: z.string().min(1).optional(),
  APPLE_SIGN_IN_ENABLED: z.enum(["true", "false"]).default("true"),
  APPLE_CLIENT_ID: z.string().min(1).default("com.hodlboard.app"),
  ADMIN_EMAILS: optionalEnvValue(z.string().min(3)),
  ENCRYPTION_KEY: encryptionKeySchema,
  BINANCE_API_BASE_URL: z.string().url().default("https://api.binance.com"),
  OKX_API_BASE_URL: z.string().url().default("https://www.okx.com"),
  SCHWAB_API_BASE_URL: z.string().url().default("https://api.schwabapi.com"),
  SCHWAB_CLIENT_ID: z.string().optional(),
  SCHWAB_CLIENT_SECRET: z.string().optional(),
  SCHWAB_CALLBACK_URL: z.string().url().optional(),
  FINNHUB_API_KEY: z.string().min(1).optional(),
  FINNHUB_API_BASE_URL: z.string().url().default("https://finnhub.io/api/v1"),
  MARKETAUX_API_TOKEN: optionalEnvValue(z.string().min(1)),
  MARKETAUX_API_BASE_URL: z.string().url().default("https://api.marketaux.com"),
  RESEND_API_KEY: optionalEnvValue(z.string().startsWith("re_")),
  RESEND_FROM_EMAIL: optionalEnvValue(z.string().min(3)),
  RESEND_REPLY_TO_EMAIL: optionalEnvValue(z.string().email()),
  MOBILE_ALLOWED_ORIGINS: optionalEnvValue(z.string().min(1)),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
