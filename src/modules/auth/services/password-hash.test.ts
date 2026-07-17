import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password-hash";

describe("password hashing", () => {
  it("verifies the original password and rejects a different password", async () => {
    const hash = await hashPassword("a long test password");
    expect(hash).not.toContain("a long test password");
    await expect(verifyPassword("a long test password", hash)).resolves.toBe(
      true,
    );
    await expect(verifyPassword("a different password", hash)).resolves.toBe(
      false,
    );
  });

  it("rejects malformed or unsupported hashes", async () => {
    await expect(verifyPassword("password", "not-a-hash")).resolves.toBe(false);
    await expect(
      verifyPassword("password", "scrypt$1$8$1$c2FsdA$aGFzaA"),
    ).resolves.toBe(false);
  });
});
