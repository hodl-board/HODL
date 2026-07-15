import "server-only";

import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import {
  decryptCredential,
  encryptCredential,
} from "@/modules/auth/services/credential-encryption";

const schwabCredentialsSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  tokenType: z.string().min(1),
  scope: z.string().optional(),
  issuedAt: z.number().int().positive(),
  expiresAt: z.number().int().positive(),
});

export type SchwabCredentials = z.infer<typeof schwabCredentialsSchema>;

export function sealSchwabCredentials(credentials: SchwabCredentials): string {
  return encryptCredential(
    JSON.stringify(schwabCredentialsSchema.parse(credentials)),
    getServerEnv().ENCRYPTION_KEY,
  );
}

export function openSchwabCredentials(encrypted: string): SchwabCredentials {
  return schwabCredentialsSchema.parse(
    JSON.parse(
      decryptCredential(encrypted, getServerEnv().ENCRYPTION_KEY),
    ) as unknown,
  );
}
