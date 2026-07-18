CREATE TABLE "MarketNewsArticle" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "similarSourceCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketNewsArticle_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MarketNewsEntity" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "providerSymbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "assetType" "AssetType" NOT NULL,
    "industry" TEXT,
    "sentimentScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "matchScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketNewsEntity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MarketNewsArticle_provider_externalId_key" ON "MarketNewsArticle"("provider", "externalId");
CREATE INDEX "MarketNewsArticle_publishedAt_idx" ON "MarketNewsArticle"("publishedAt");
CREATE UNIQUE INDEX "MarketNewsEntity_articleId_providerSymbol_key" ON "MarketNewsEntity"("articleId", "providerSymbol");
CREATE INDEX "MarketNewsEntity_symbol_idx" ON "MarketNewsEntity"("symbol");
CREATE INDEX "MarketNewsEntity_assetType_idx" ON "MarketNewsEntity"("assetType");

ALTER TABLE "MarketNewsEntity" ADD CONSTRAINT "MarketNewsEntity_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "MarketNewsArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
