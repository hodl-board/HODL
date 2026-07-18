import { beforeEach, describe, expect, it, vi } from "vitest";

const { createPasswordAccount } = vi.hoisted(() => ({
  createPasswordAccount: vi.fn(),
}));

vi.mock("@/modules/auth/services/password-registration", () => ({
  createPasswordAccount,
}));

import { POST } from "@/app/api/mobile/v1/auth/register/route";

function registrationRequest(body: unknown) {
  return new Request("https://hodl.example/api/mobile/v1/auth/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "capacitor://localhost",
    },
    body: JSON.stringify(body),
  });
}

const validRegistration = {
  name: "Mobile User",
  email: "MOBILE@EXAMPLE.COM",
  password: "correct horse battery staple",
  confirmPassword: "correct horse battery staple",
  remember: true,
};

describe("mobile password registration", () => {
  beforeEach(() => {
    createPasswordAccount.mockReset();
  });

  it("validates registration details before creating an account", async () => {
    const response = await POST(registrationRequest({}));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: "INVALID_REQUEST",
      fieldErrors: {
        name: expect.any(String),
        email: expect.any(String),
        password: expect.any(String),
        confirmPassword: expect.any(String),
      },
    });
    expect(createPasswordAccount).not.toHaveBeenCalled();
  });

  it("creates a normalized account and asks the client to verify email", async () => {
    createPasswordAccount.mockResolvedValue({ ok: true });

    const response = await POST(registrationRequest(validRegistration));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true });
    expect(createPasswordAccount).toHaveBeenCalledWith({
      name: "Mobile User",
      email: "mobile@example.com",
      password: "correct horse battery staple",
    });
  });

  it("returns a conflict for an existing email", async () => {
    createPasswordAccount.mockResolvedValue({
      ok: false,
      reason: "email_exists",
    });

    const response = await POST(registrationRequest(validRegistration));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "EMAIL_ALREADY_EXISTS" });
  });
});
