import { describe, expect, it } from "vitest";
import { resolveLoginSessionId } from "@/modules/auth/services/login-session-id";

describe("login session ID", () => {
  it("keeps the same ID while a user navigates within one login", () => {
    expect(
      resolveLoginSessionId({
        current: "login-1",
        issuedAt: 100,
        subject: "user-1",
        createId: () => "unexpected",
      }),
    ).toBe("login-1");
  });

  it("creates a new ID only when authentication starts a new login", () => {
    expect(
      resolveLoginSessionId({
        current: "login-1",
        isNewSignIn: true,
        createId: () => "login-2",
      }),
    ).toBe("login-2");
  });

  it("uses a stable issued-at fallback for sessions created before the fix", () => {
    expect(resolveLoginSessionId({ issuedAt: 100, subject: "user-1" })).toBe(
      "issued-100",
    );
  });
});
