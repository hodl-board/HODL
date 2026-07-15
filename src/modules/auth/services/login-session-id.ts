import { randomUUID } from "node:crypto";

interface ResolveLoginSessionIdInput {
  current?: unknown;
  isNewSignIn?: boolean;
  issuedAt?: number;
  subject?: string;
  createId?: () => string;
}

export function resolveLoginSessionId({
  current,
  isNewSignIn = false,
  issuedAt,
  subject,
  createId = randomUUID,
}: ResolveLoginSessionIdInput): string {
  if (isNewSignIn) return createId();
  if (typeof current === "string" && current.length > 0) return current;
  if (Number.isFinite(issuedAt)) return `issued-${issuedAt}`;
  if (subject) return `user-${subject}`;
  return createId();
}
