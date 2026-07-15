-- AlterTable
ALTER TABLE "BrokerConnection"
ADD COLUMN "permissions" JSONB,
ADD COLUMN "syncCursor" JSONB;

-- AlterTable
ALTER TABLE "Holding"
ADD COLUMN "dailyChange" DECIMAL(18,8) NOT NULL DEFAULT 0;
