import { describe, expect, it } from "vitest";
import {
  createMobileMfaTicket,
  verifyMobileMfaTicket,
} from "@/modules/mobile-api/mobile-session";

describe("mobile MFA tickets", () => {
  it("round-trips only the mobile MFA session claims", () => {
    const token = createMobileMfaTicket({
      userId: "user-1",
      sessionMaxAgeSeconds: 3600,
      deviceName: "Test iPhone",
      platform: "ios",
    });

    const claims = verifyMobileMfaTicket(token);

    expect(claims).toMatchObject({
      sub: "user-1",
      purpose: "mobile_mfa",
      sessionMaxAgeSeconds: 3600,
      deviceName: "Test iPhone",
      platform: "ios",
    });
  });

  it("rejects a malformed ticket", () => {
    expect(() => verifyMobileMfaTicket("not-a-token")).toThrow();
  });
});
