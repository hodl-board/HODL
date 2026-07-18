import { beforeEach, describe, expect, it, vi } from "vitest";

const { authenticatePasswordCredentials } = vi.hoisted(() => ({
  authenticatePasswordCredentials: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDb: vi.fn(),
}));

vi.mock("@/modules/auth/services/password-authentication", () => ({
  authenticatePasswordCredentials,
}));

vi.mock("@/modules/mobile-api/mobile-session", () => ({
  createMobileMfaTicket: vi.fn(),
  createMobileSession: vi.fn(),
}));

import { POST } from "./route";

describe("POST /api/mobile/v1/auth/login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authenticatePasswordCredentials.mockResolvedValue(null);
  });

  it("normalizes surrounding whitespace and casing in the email", async () => {
    const request = new Request("http://localhost/api/mobile/v1/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "  USER@Example.com  ",
        password: "password",
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(401);
    expect(authenticatePasswordCredentials).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "user@example.com",
        password: "password",
      }),
      request,
    );
  });
});
