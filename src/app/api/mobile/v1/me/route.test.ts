import { beforeEach, describe, expect, it, vi } from "vitest";

const { userUpdate } = vi.hoisted(() => ({
  userUpdate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDb: () => ({
    user: { findUnique: vi.fn(), update: userUpdate },
  }),
}));

vi.mock("@/modules/mobile-api/http", () => ({
  mobileJson: (_request: Request, body: unknown, init?: ResponseInit) =>
    Response.json(body, init),
  mobileOptions: vi.fn(),
  requireMobileIdentity: vi.fn().mockResolvedValue({ userId: "user-1" }),
}));

import { PATCH } from "./route";

describe("PATCH /api/mobile/v1/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userUpdate.mockResolvedValue({
      id: "user-1",
      name: "Allen",
      email: "allen@example.com",
      image: null,
      baseCurrency: "HKD",
      hideSmallBalances: true,
    });
  });

  it("updates the same portfolio preferences exposed on the web", async () => {
    const request = new Request("http://localhost/api/mobile/v1/me", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        baseCurrency: "HKD",
        hideSmallBalances: true,
      }),
    });

    const response = await PATCH(request);

    expect(response.status).toBe(200);
    expect(userUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user-1" },
        data: { baseCurrency: "HKD", hideSmallBalances: true },
      }),
    );
  });

  it("rejects unsupported preference values", async () => {
    const request = new Request("http://localhost/api/mobile/v1/me", {
      method: "PATCH",
      body: JSON.stringify({
        baseCurrency: "EUR",
        hideSmallBalances: true,
      }),
    });

    const response = await PATCH(request);

    expect(response.status).toBe(400);
    expect(userUpdate).not.toHaveBeenCalled();
  });
});
