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

export const serverEnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32),
  AUTH_URL: z.string().url().optional(),
  AUTH_GOOGLE_ID: z.string().min(1).optional(),
  AUTH_GOOGLE_SECRET: z.string().min(1).optional(),
  ENCRYPTION_KEY: encryptionKeySchema,
  BINANCE_API_BASE_URL: z.string().url().default("https://api.binance.com"),
  SCHWAB_API_BASE_URL: z.string().url().default("https://api.schwabapi.com"),
  SCHWAB_CLIENT_ID: z.string().optional(),
  SCHWAB_CLIENT_SECRET: z.string().optional(),
  SCHWAB_CALLBACK_URL: z.string().url().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
