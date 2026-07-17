CREATE TABLE "PasswordSignInAttempt" (
    "id" TEXT NOT NULL,
    "emailHash" TEXT NOT NULL,
    "ipHash" TEXT,
    "successful" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordSignInAttempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PasswordSignInAttempt_emailHash_successful_createdAt_idx"
ON "PasswordSignInAttempt"("emailHash", "successful", "createdAt");

CREATE INDEX "PasswordSignInAttempt_ipHash_successful_createdAt_idx"
ON "PasswordSignInAttempt"("ipHash", "successful", "createdAt");
