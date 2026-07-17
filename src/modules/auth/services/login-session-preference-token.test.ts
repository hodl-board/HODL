import { describe, expect, it } from "vitest";
import {
  createLoginSessionPreferenceToken,
  readLoginSessionPreferenceToken,
} from "./login-session-preference-token";

const secret = "a".repeat(32);

describe("login session preference token", () => {
  it("preserves a signed remember-me preference", () => {
    const token = createLoginSessionPreferenceToken(
      { remember: true, expiresAt: 2_000 },
      secret,
    );
    expect(readLoginSessionPreferenceToken(token, secret, 1_000)).toBe(true);
  });

  it("rejects expired or tampered preferences", () => {
    const token = createLoginSessionPreferenceToken(
      { remember: false, expiresAt: 2_000 },
      secret,
    );
    expect(readLoginSessionPreferenceToken(token, secret, 2_001)).toBeNull();
    expect(
      readLoginSessionPreferenceToken(`${token}x`, secret, 1_000),
    ).toBeNull();
  });
});
