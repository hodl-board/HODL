import "server-only";

import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import {
  decryptCredential,
  encryptCredential,
} from "@/modules/auth/services/credential-encryption";
import {
  coinbaseSigningAlgorithm,
  normalizeCoinbasePrivateKey,
} from "@/modules/broker-connections/clients/coinbase-jwt";

const credentialsSchema = z.object({
  keyName: z
    .string()
    .trim()
    .regex(/^organizations\/[^/]+\/apiKeys\/[^/]+$/)
    .max(255),
  privateKey: z
    .string()
    .min(40)
    .max(10_000)
    .transform(normalizeCoinbasePrivateKey),
});

export type StoredCoinbaseCredentials = z.infer<typeof credentialsSchema>;

export class CoinbaseCredentialConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CoinbaseCredentialConfigurationError";
  }
}

function parseCredentials(credentials: unknown): StoredCoinbaseCredentials {
  try {
    const parsed = credentialsSchema.parse(credentials);
    coinbaseSigningAlgorithm(parsed.privateKey);
    return parsed;
  } catch {
    throw new CoinbaseCredentialConfigurationError(
      "Paste a valid Coinbase Ed25519 API secret or ECDSA private key exactly as shown.",
    );
  }
}

export function sealCoinbaseCredentials(
  credentials: StoredCoinbaseCredentials,
): string {
  return encryptCredential(
    JSON.stringify(parseCredentials(credentials)),
    getServerEnv().ENCRYPTION_KEY,
  );
}

export function openCoinbaseCredentials(
  encrypted: string,
): StoredCoinbaseCredentials {
  return parseCredentials(
    JSON.parse(
      decryptCredential(encrypted, getServerEnv().ENCRYPTION_KEY),
    ) as unknown,
  );
}
