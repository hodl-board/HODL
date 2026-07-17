import { describe, expect, it } from "vitest";
import {
  normalizeSessionMaxAge,
  REMEMBERED_SESSION_MAX_AGE_SECONDS,
  sessionMaxAgeForRemembered,
  STANDARD_SESSION_MAX_AGE_SECONDS,
} from "./session-duration";

describe("login session duration", () => {
  it("uses 12 hours by default and 30 days only when selected", () => {
    expect(sessionMaxAgeForRemembered(false)).toBe(
      STANDARD_SESSION_MAX_AGE_SECONDS,
    );
    expect(sessionMaxAgeForRemembered(true)).toBe(
      REMEMBERED_SESSION_MAX_AGE_SECONDS,
    );
  });

  it("does not accept arbitrary client-supplied durations", () => {
    expect(normalizeSessionMaxAge(REMEMBERED_SESSION_MAX_AGE_SECONDS)).toBe(
      REMEMBERED_SESSION_MAX_AGE_SECONDS,
    );
    expect(normalizeSessionMaxAge(Number.MAX_SAFE_INTEGER)).toBe(
      STANDARD_SESSION_MAX_AGE_SECONDS,
    );
  });
});
