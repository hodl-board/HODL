import { generateKeyPairSync, verify as cryptoVerify } from "node:crypto";
import { decode, verify } from "jsonwebtoken";
import { describe, expect, it } from "vitest";
import { createCoinbaseJwt, normalizeCoinbasePrivateKey } from "./coinbase-jwt";

describe("Coinbase JWT signing", () => {
  it("creates an ES256 token bound to the request path", () => {
    const { privateKey, publicKey } = generateKeyPairSync("ec", {
      namedCurve: "P-256",
    });
    const keyName = "organizations/org/apiKeys/key";
    const token = createCoinbaseJwt(
      {
        keyName,
        privateKey: privateKey
          .export({ type: "pkcs8", format: "pem" })
          .toString(),
      },
      "GET",
      "/v2/accounts",
      1_800_000_000,
    );
    const payload = verify(token, publicKey, {
      algorithms: ["ES256"],
      clockTimestamp: 1_800_000_001,
    });
    const header = decode(token, { complete: true })?.header;

    expect(payload).toMatchObject({
      iss: "cdp",
      sub: keyName,
      nbf: 1_800_000_000,
      exp: 1_800_000_120,
      uri: "GET api.coinbase.com/v2/accounts",
    });
    expect(header).toMatchObject({ alg: "ES256", kid: keyName });
    expect((header as { nonce?: string } | undefined)?.nonce).toMatch(
      /^[a-f0-9]{32}$/,
    );
  });

  it("restores escaped PEM newlines", () => {
    expect(normalizeCoinbasePrivateKey("  first\\nsecond  ")).toBe(
      "first\nsecond",
    );
  });

  it("signs Coinbase requests with a raw Ed25519 secret", () => {
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const seed = privateKey
      .export({ type: "pkcs8", format: "der" })
      .subarray(-32);
    const rawPublicKey = publicKey
      .export({ type: "spki", format: "der" })
      .subarray(-32);
    const token = createCoinbaseJwt(
      {
        keyName: "organizations/org/apiKeys/ed-key",
        privateKey: Buffer.concat([seed, rawPublicKey]).toString("base64"),
      },
      "GET",
      "/api/v3/brokerage/accounts",
      1_800_000_000,
    );
    const [header, body, signature] = token.split(".");
    const payload = decode(token);

    expect(payload).toMatchObject({
      uri: "GET api.coinbase.com/api/v3/brokerage/accounts",
    });
    expect(
      cryptoVerify(
        null,
        Buffer.from(`${header}.${body}`),
        publicKey,
        Buffer.from(signature!, "base64url"),
      ),
    ).toBe(true);
    expect(decode(token, { complete: true })?.header.alg).toBe("EdDSA");
  });
});
