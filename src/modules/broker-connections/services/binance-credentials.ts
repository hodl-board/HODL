import "server-only";

import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import {
  decryptCredential,
  encryptCredential,
} from "@/modules/auth/services/credential-encryption";

const credentialsSchema = z.object({
  apiKey: z.string().min(16).max(255),
  secretKey: z.string().min(16).max(255),
});

export type StoredBinanceCredentials = z.infer<typeof credentialsSchema>;

export function sealBinanceCredentials(
  credentials: StoredBinanceCredentials,
): string {
  return encryptCredential(
    JSON.stringify(credentialsSchema.parse(credentials)),
    getServerEnv().ENCRYPTION_KEY,
  );
}

export function openBinanceCredentials(
  encrypted: string,
): StoredBinanceCredentials {
  return credentialsSchema.parse(
    JSON.parse(
      decryptCredential(encrypted, getServerEnv().ENCRYPTION_KEY),
    ) as unknown,
  );
}
