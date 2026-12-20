-- CreateEnum
CREATE TYPE "BlacklistKind" AS ENUM ('PHONE', 'EMAIL', 'GAME_ID', 'IP');

-- CreateTable
CREATE TABLE "BlacklistEntry" (
    "id" TEXT NOT NULL,
    "kind" "BlacklistKind" NOT NULL,
    "value" TEXT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlacklistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReconciliationRun" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "gatewayTotalCount" INTEGER NOT NULL DEFAULT 0,
    "orderPaidCount" INTEGER NOT NULL DEFAULT 0,
    "supplierSuccessCount" INTEGER NOT NULL DEFAULT 0,
    "matchedCount" INTEGER NOT NULL DEFAULT 0,
    "mismatchCount" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT NOT NULL DEFAULT '',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReconciliationRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BlacklistEntry_active_kind_idx" ON "BlacklistEntry"("active", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "BlacklistEntry_kind_value_key" ON "BlacklistEntry"("kind", "value");

-- CreateIndex
CREATE UNIQUE INDEX "ReconciliationRun_date_key" ON "ReconciliationRun"("date");

-- AddForeignKey
ALTER TABLE "BlacklistEntry" ADD CONSTRAINT "BlacklistEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "CmsUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconciliationRun" ADD CONSTRAINT "ReconciliationRun_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "CmsUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

