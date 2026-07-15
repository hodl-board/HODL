import "server-only";

import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import {
  decryptCredential,
  encryptCredential,
} from "@/modules/auth/services/credential-encryption";

const credentialsSchema = z.object({
  apiKey: z.string().min(8).max(255),
  secretKey: z.string().min(8).max(255),
  passphrase: z.string().min(1).max(255),
});

export type StoredOkxCredentials = z.infer<typeof credentialsSchema>;

export function sealOkxCredentials(credentials: StoredOkxCredentials): string {
  return encryptCredential(
    JSON.stringify(credentialsSchema.parse(credentials)),
    getServerEnv().ENCRYPTION_KEY,
  );
}

export function openOkxCredentials(encrypted: string): StoredOkxCredentials {
  return credentialsSchema.parse(
    JSON.parse(
      decryptCredential(encrypted, getServerEnv().ENCRYPTION_KEY),
    ) as unknown,
  );
}
