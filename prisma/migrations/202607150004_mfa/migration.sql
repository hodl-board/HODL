ALTER TABLE "User"
ADD COLUMN "mfaSecretEncrypted" TEXT,
ADD COLUMN "mfaPendingSecretEncrypted" TEXT,
ADD COLUMN "mfaPendingExpiresAt" TIMESTAMP(3),
ADD COLUMN "mfaEnabledAt" TIMESTAMP(3),
ADD COLUMN "mfaLastUsedStep" INTEGER,
ADD COLUMN "mfaFailedAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "mfaLockedUntil" TIMESTAMP(3);

CREATE TABLE "MfaRecoveryCode" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MfaRecoveryCode_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MfaRecoveryCode_userId_codeHash_key"
ON "MfaRecoveryCode"("userId", "codeHash");

CREATE INDEX "MfaRecoveryCode_userId_usedAt_idx"
ON "MfaRecoveryCode"("userId", "usedAt");

ALTER TABLE "MfaRecoveryCode"
ADD CONSTRAINT "MfaRecoveryCode_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
