import "server-only";

import { getDb } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import {
  decryptCredential,
  encryptCredential,
} from "@/modules/auth/services/credential-encryption";
import {
  createMfaEnrollment,
  createRecoveryCodes,
  hashRecoveryCode,
  normalizeRecoveryCode,
  validateMfaTotp,
} from "@/modules/auth/services/mfa-totp";

const ENROLLMENT_TTL_MS = 10 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

interface VerificationFailure {
  ok: false;
  reason?: "invalid" | "locked" | "not_enabled" | "replayed";
  lockedUntil?: Date;
}

interface VerificationSuccess {
  ok: true;
  method: "totp" | "recovery";
}

type VerificationResult = VerificationFailure | VerificationSuccess;

function encryptSecret(secret: string): string {
  return encryptCredential(secret, getServerEnv().ENCRYPTION_KEY);
}

function decryptSecret(secret: string): string {
  return decryptCredential(secret, getServerEnv().ENCRYPTION_KEY);
}

async function recordFailedAttempt(
  userId: string,
  reason: VerificationFailure["reason"] = "invalid",
): Promise<VerificationFailure> {
  const db = getDb();
  const user = await db.user.update({
    where: { id: userId },
    data: {
      mfaFailedAttempts: { increment: 1 },
      mfaLockedUntil: null,
    },
    select: { mfaFailedAttempts: true },
  });
  const shouldLock = user.mfaFailedAttempts >= MAX_FAILED_ATTEMPTS;
  const lockedUntil = shouldLock
    ? new Date(Date.now() + LOCK_DURATION_MS)
    : undefined;
  if (lockedUntil) {
    await db.user.update({
      where: { id: userId },
      data: { mfaFailedAttempts: 0, mfaLockedUntil: lockedUntil },
    });
  }
  await db.auditLog.create({
    data: {
      userId,
      action: "MFA_CHALLENGE_FAILED",
      entityType: "User",
      entityId: userId,
      metadata: {
        attempt: user.mfaFailedAttempts,
        locked: shouldLock,
      },
    },
  });
  return shouldLock
    ? { ok: false, reason: "locked", lockedUntil }
    : { ok: false, reason };
}

async function recordSuccessfulAttempt(
  userId: string,
  method: "totp" | "recovery",
): Promise<void> {
  await getDb().$transaction([
    getDb().user.update({
      where: { id: userId },
      data: { mfaFailedAttempts: 0, mfaLockedUntil: null },
    }),
    getDb().auditLog.create({
      data: {
        userId,
        action: "MFA_CHALLENGE_SUCCEEDED",
        entityType: "User",
        entityId: userId,
        metadata: { method },
      },
    }),
  ]);
}

export async function beginMfaEnrollment(
  userId: string,
  label: string,
): Promise<{ secret: string; uri: string; expiresAt: Date }> {
  const enrollment = createMfaEnrollment(label);
  const expiresAt = new Date(Date.now() + ENROLLMENT_TTL_MS);
  await getDb().user.update({
    where: { id: userId },
    data: {
      mfaPendingSecretEncrypted: encryptSecret(enrollment.secret),
      mfaPendingExpiresAt: expiresAt,
    },
  });
  return { ...enrollment, expiresAt };
}

export async function confirmMfaEnrollment(
  userId: string,
  token: string,
): Promise<{ ok: true; recoveryCodes: string[] } | VerificationFailure> {
  const db = getDb();
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      mfaEnabledAt: true,
      mfaPendingSecretEncrypted: true,
      mfaPendingExpiresAt: true,
      mfaLockedUntil: true,
    },
  });
  if (
    !user ||
    user.mfaEnabledAt ||
    !user.mfaPendingSecretEncrypted ||
    !user.mfaPendingExpiresAt ||
    user.mfaPendingExpiresAt <= new Date()
  ) {
    return { ok: false, reason: "not_enabled" };
  }
  if (user.mfaLockedUntil && user.mfaLockedUntil > new Date()) {
    return { ok: false, reason: "locked", lockedUntil: user.mfaLockedUntil };
  }

  const secret = decryptSecret(user.mfaPendingSecretEncrypted);
  const step = validateMfaTotp(secret, token);
  if (step === null) return recordFailedAttempt(userId);
  const recoveryCodes = createRecoveryCodes();

  const enabled = await db.$transaction(async (tx) => {
    const update = await tx.user.updateMany({
      where: {
        id: userId,
        mfaEnabledAt: null,
        mfaPendingSecretEncrypted: user.mfaPendingSecretEncrypted,
        mfaPendingExpiresAt: { gt: new Date() },
      },
      data: {
        mfaSecretEncrypted: user.mfaPendingSecretEncrypted,
        mfaPendingSecretEncrypted: null,
        mfaPendingExpiresAt: null,
        mfaEnabledAt: new Date(),
        mfaLastUsedStep: step,
        mfaFailedAttempts: 0,
        mfaLockedUntil: null,
      },
    });
    if (update.count !== 1) return false;
    await tx.mfaRecoveryCode.deleteMany({ where: { userId } });
    await tx.mfaRecoveryCode.createMany({
      data: recoveryCodes.map((entry) => ({
        userId,
        codeHash: entry.hash,
      })),
    });
    await tx.auditLog.create({
      data: {
        userId,
        action: "MFA_ENABLED",
        entityType: "User",
        entityId: userId,
        metadata: { recoveryCodes: recoveryCodes.length },
      },
    });
    return true;
  });

  return enabled
    ? { ok: true, recoveryCodes: recoveryCodes.map((entry) => entry.code) }
    : { ok: false, reason: "not_enabled" };
}

export async function verifyMfaCode(
  userId: string,
  code: string,
): Promise<VerificationResult> {
  const db = getDb();
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      mfaSecretEncrypted: true,
      mfaEnabledAt: true,
      mfaLastUsedStep: true,
      mfaLockedUntil: true,
    },
  });
  if (!user?.mfaEnabledAt || !user.mfaSecretEncrypted) {
    return { ok: false, reason: "not_enabled" };
  }
  if (user.mfaLockedUntil && user.mfaLockedUntil > new Date()) {
    return { ok: false, reason: "locked", lockedUntil: user.mfaLockedUntil };
  }

  const secret = decryptSecret(user.mfaSecretEncrypted);
  const step = validateMfaTotp(secret, code);
  if (step !== null) {
    if (user.mfaLastUsedStep !== null && step <= user.mfaLastUsedStep) {
      return recordFailedAttempt(userId, "replayed");
    }
    const accepted = await db.user.updateMany({
      where: {
        id: userId,
        OR: [{ mfaLastUsedStep: null }, { mfaLastUsedStep: { lt: step } }],
      },
      data: { mfaLastUsedStep: step },
    });
    if (accepted.count !== 1) return recordFailedAttempt(userId, "replayed");
    await recordSuccessfulAttempt(userId, "totp");
    return { ok: true, method: "totp" };
  }

  const normalizedRecoveryCode = normalizeRecoveryCode(code);
  if (normalizedRecoveryCode.length === 20) {
    const usedAt = new Date();
    const recovery = await db.mfaRecoveryCode.updateMany({
      where: {
        userId,
        codeHash: hashRecoveryCode(normalizedRecoveryCode),
        usedAt: null,
      },
      data: { usedAt },
    });
    if (recovery.count === 1) {
      await recordSuccessfulAttempt(userId, "recovery");
      return { ok: true, method: "recovery" };
    }
  }

  return recordFailedAttempt(userId);
}

export async function disableMfaForUser(
  userId: string,
  code: string,
): Promise<VerificationResult> {
  const verified = await verifyMfaCode(userId, code);
  if (!verified.ok) return verified;
  const db = getDb();
  await db.$transaction([
    db.mfaRecoveryCode.deleteMany({ where: { userId } }),
    db.user.update({
      where: { id: userId },
      data: {
        mfaSecretEncrypted: null,
        mfaPendingSecretEncrypted: null,
        mfaPendingExpiresAt: null,
        mfaEnabledAt: null,
        mfaLastUsedStep: null,
        mfaFailedAttempts: 0,
        mfaLockedUntil: null,
      },
    }),
    db.auditLog.create({
      data: {
        userId,
        action: "MFA_DISABLED",
        entityType: "User",
        entityId: userId,
        metadata: { verificationMethod: verified.method },
      },
    }),
  ]);
  return verified;
}

export async function getMfaSettings(userId: string): Promise<{
  enabled: boolean;
  enabledAt: Date | null;
  unusedRecoveryCodes: number;
}> {
  const db = getDb();
  const [user, unusedRecoveryCodes] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { mfaEnabledAt: true },
    }),
    db.mfaRecoveryCode.count({ where: { userId, usedAt: null } }),
  ]);
  return {
    enabled: Boolean(user?.mfaEnabledAt),
    enabledAt: user?.mfaEnabledAt ?? null,
    unusedRecoveryCodes,
  };
}
