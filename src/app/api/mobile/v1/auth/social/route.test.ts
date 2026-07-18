import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  createMfaTicket: vi.fn(),
  createSession: vi.fn(),
}));

vi.mock("@/modules/mobile-api/social-identity", () => ({
  authenticateMobileSocialIdentity: mocks.authenticate,
}));
vi.mock("@/modules/mobile-api/mobile-session", () => ({
  createMobileMfaTicket: mocks.createMfaTicket,
  createMobileSession: mocks.createSession,
}));

import { POST } from "./route";

function request(body: unknown) {
  return new Request("https://hodl.example/api/mobile/v1/auth/social", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "capacitor://localhost",
    },
    body: JSON.stringify(body),
  });
}

const input = {
  provider: "google",
  idToken: "a".repeat(120),
  remember: true,
};

describe("mobile social authentication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createSession.mockResolvedValue({ accessToken: "access" });
    mocks.createMfaTicket.mockReturnValue("mfa-ticket");
  });

  it("creates a mobile session after a verified provider identity", async () => {
    mocks.authenticate.mockResolvedValue({
      id: "user-1",
      mfaEnabledAt: null,
    });

    const response = await POST(request(input));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      mfaRequired: false,
      tokens: { accessToken: "access" },
    });
    expect(mocks.createSession).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "user-1", platform: "ios" }),
    );
  });

  it("preserves MFA for social sign-in", async () => {
    mocks.authenticate.mockResolvedValue({
      id: "user-1",
      mfaEnabledAt: new Date(),
    });

    const response = await POST(request(input));

    expect(await response.json()).toEqual({
      mfaRequired: true,
      mfaTicket: "mfa-ticket",
    });
    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it("does not expose provider verification details", async () => {
    mocks.authenticate.mockRejectedValue(new Error("JWT signature mismatch"));

    const response = await POST(request(input));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "SOCIAL_LOGIN_FAILED" });
  });
});
