import { describe, expect, it } from "vitest";
import { isDemoAccountEnabled } from "./demo-account";

describe("demo account gate", () => {
  it("requires both the test environment and explicit enablement", () => {
    expect(
      isDemoAccountEnabled({ APP_ENV: "test", DEMO_ACCOUNT_ENABLED: "true" }),
    ).toBe(true);
    expect(
      isDemoAccountEnabled({
        APP_ENV: "production",
        DEMO_ACCOUNT_ENABLED: "true",
      }),
    ).toBe(false);
    expect(isDemoAccountEnabled({ APP_ENV: "test" })).toBe(false);
  });
});
