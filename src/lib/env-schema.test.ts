import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { serverEnvSchema } from "./env-schema";

const baseEnv = {
  DATABASE_URL: "postgresql://hodl:hodl@localhost:5432/hodl",
  AUTH_SECRET: "a".repeat(32),
};

describe("server environment", () => {
  it("accepts a Base64-encoded 32-byte encryption key", () => {
    const result = serverEnvSchema.safeParse({
      ...baseEnv,
      ENCRYPTION_KEY: randomBytes(32).toString("base64"),
    });

    expect(result.success).toBe(true);
  });

  it("rejects a key whose text is long enough but decodes below 32 bytes", () => {
    const result = serverEnvSchema.safeParse({
      ...baseEnv,
      ENCRYPTION_KEY: "replace-with-32-byte-base64-key",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["ENCRYPTION_KEY"]);
    }
  });

  it("accepts a complete Resend configuration", () => {
    const result = serverEnvSchema.safeParse({
      ...baseEnv,
      ENCRYPTION_KEY: randomBytes(32).toString("base64"),
      RESEND_API_KEY: "re_test_key",
      RESEND_FROM_EMAIL: "HODL <noreply@example.com>",
      RESEND_REPLY_TO_EMAIL: "support@example.com",
    });

    expect(result.success).toBe(true);
  });

  it("accepts email delivery being only partially configured", () => {
    const result = serverEnvSchema.safeParse({
      ...baseEnv,
      ENCRYPTION_KEY: randomBytes(32).toString("base64"),
      RESEND_API_KEY: "re_test_key",
    });

    expect(result.success).toBe(true);
  });
});
