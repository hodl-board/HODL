import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptCredential, encryptCredential } from "./credential-encryption";

describe("credential encryption", () => {
  it("round-trips secrets with AES-256-GCM and random nonces", () => {
    const key = randomBytes(32).toString("base64");
    const first = encryptCredential("never-log-this", key);
    const second = encryptCredential("never-log-this", key);
    expect(first).not.toBe(second);
    expect(decryptCredential(first, key)).toBe("never-log-this");
  });
});
