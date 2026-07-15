CREATE TABLE "EmailSignInRequest" (
    "id" TEXT NOT NULL,
    "emailHash" TEXT NOT NULL,
    "ipHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailSignInRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmailSignInRequest_emailHash_createdAt_idx"
ON "EmailSignInRequest"("emailHash", "createdAt");

CREATE INDEX "EmailSignInRequest_ipHash_createdAt_idx"
ON "EmailSignInRequest"("ipHash", "createdAt");
