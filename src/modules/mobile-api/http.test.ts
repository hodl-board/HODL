import { afterEach, describe, expect, it } from "vitest";
import { invalidMobileOrigin, mobileOptions } from "@/modules/mobile-api/http";

const originalOrigins = process.env.MOBILE_ALLOWED_ORIGINS;

afterEach(() => {
  if (originalOrigins === undefined) delete process.env.MOBILE_ALLOWED_ORIGINS;
  else process.env.MOBILE_ALLOWED_ORIGINS = originalOrigins;
});

describe("mobile API origins", () => {
  it("allows the packaged Capacitor origin", () => {
    const request = new Request("https://hodl.example/api/mobile/v1/me", {
      method: "OPTIONS",
      headers: { Origin: "capacitor://localhost" },
    });

    const response = mobileOptions(request);

    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
      "capacitor://localhost",
    );
    expect(response.headers.get("Access-Control-Allow-Methods")).toContain(
      "PATCH",
    );
  });

  it("rejects an unconfigured browser origin", () => {
    process.env.MOBILE_ALLOWED_ORIGINS = "http://localhost:5173";
    const request = new Request("https://hodl.example/api/mobile/v1/me", {
      headers: { Origin: "https://malicious.example" },
    });

    expect(invalidMobileOrigin(request)).toBe(true);
    expect(mobileOptions(request).status).toBe(403);
  });
});
