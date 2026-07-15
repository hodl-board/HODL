import { afterEach, describe, expect, it } from "vitest";
import { safeMfaCallback } from "@/modules/auth/services/mfa-callback";

const originalAuthUrl = process.env.AUTH_URL;

afterEach(() => {
  if (originalAuthUrl === undefined) delete process.env.AUTH_URL;
  else process.env.AUTH_URL = originalAuthUrl;
});

describe("safe MFA callback", () => {
  it("accepts admin paths and preserves their filters", () => {
    expect(safeMfaCallback("/admin/api-logs?status=error")).toBe(
      "/admin/api-logs?status=error",
    );
  });

  it("converts same-origin absolute callbacks to local paths", () => {
    process.env.AUTH_URL = "https://test.hodlboard.com";
    expect(
      safeMfaCallback(
        "https://test.hodlboard.com/admin/users?q=support%40hodlboard.com",
      ),
    ).toBe("/admin/users?q=support%40hodlboard.com");
  });

  it("rejects external and unsupported callback URLs", () => {
    process.env.AUTH_URL = "https://test.hodlboard.com";
    expect(safeMfaCallback("https://example.com/admin/users")).toBe(
      "/dashboard",
    );
    expect(safeMfaCallback("/unknown")).toBe("/dashboard");
  });
});
