import { describe, expect, it } from "vitest";
import { signOkxRequest } from "./okx-signature";

describe("OKX HMAC signing", () => {
  it("signs the timestamp, method, request path, and body as Base64", () => {
    expect(
      signOkxRequest(
        "2020-12-08T09:08:57.715Z",
        "GET",
        "/api/v5/account/balance?ccy=BTC",
        "",
        "22582BD0CFF14C41EDBF1AB98506286D",
      ),
    ).toBe("HiZhvSfMtWJA3uUIVXV3a/bSXNPCWvYFXoGCVS8V4zY=");
  });
});
