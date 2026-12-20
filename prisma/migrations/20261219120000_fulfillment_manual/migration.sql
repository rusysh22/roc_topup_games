-- CreateEnum
CREATE TYPE "FulfillmentStatus" AS ENUM ('QUEUED', 'SENT', 'RETRYING', 'SUCCESS', 'FAILED');

-- CreateEnum
CREATE TYPE "ManualTaskStatus" AS ENUM ('WAITING', 'IN_PROGRESS', 'ON_HOLD', 'DONE', 'FAILED');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- AlterTable
ALTER TABLE "Sku" ADD COLUMN     "manualSlaMinutes" INTEGER NOT NULL DEFAULT 120;

-- CreateTable
CREATE TABLE "Fulfillment" (
    "id" TEXT NOT NULL,
    "orderLineId" TEXT NOT NULL,
    "supplierId" TEXT,
    "supplierCode" TEXT NOT NULL DEFAULT '',
    "attemptRef" TEXT NOT NULL,
    "supplierRef" TEXT NOT NULL DEFAULT '',
    "status" "FulfillmentStatus" NOT NULL DEFAULT 'QUEUED',
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "errorKind" TEXT NOT NULL DEFAULT '',
    "lastError" TEXT NOT NULL DEFAULT '',
    "serial" TEXT NOT NULL DEFAULT '',
    "requestPayload" JSONB,
    "responsePayload" JSONB,
    "nextRetryAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Fulfillment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ManualTask" (
    "id" TEXT NOT NULL,
    "orderLineId" TEXT NOT NULL,
    "status" "ManualTaskStatus" NOT NULL DEFAULT 'WAITING',
    "assigneeId" TEXT,
    "slaDueAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "proofKey" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ManualTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CostChangeLog" (
    "id" TEXT NOT NULL,
    "skuId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "oldCost" BIGINT NOT NULL,
    "newCost" BIGINT NOT NULL,
    "deactivatedByLossGuard" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CostChangeLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminAlert" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "severity" "AlertSeverity" NOT NULL DEFAULT 'WARNING',
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Fulfillment_attemptRef_key" ON "Fulfillment"("attemptRef");

-- CreateIndex
CREATE INDEX "Fulfillment_orderLineId_attempt_idx" ON "Fulfillment"("orderLineId", "attempt");

-- CreateIndex
CREATE INDEX "Fulfillment_status_nextRetryAt_idx" ON "Fulfillment"("status", "nextRetryAt");

-- CreateIndex
CREATE INDEX "Fulfillment_supplierRef_idx" ON "Fulfillment"("supplierRef");

-- CreateIndex
CREATE UNIQUE INDEX "ManualTask_orderLineId_key" ON "ManualTask"("orderLineId");

-- CreateIndex
CREATE INDEX "ManualTask_status_slaDueAt_idx" ON "ManualTask"("status", "slaDueAt");

-- CreateIndex
CREATE INDEX "CostChangeLog_skuId_createdAt_idx" ON "CostChangeLog"("skuId", "createdAt");

-- CreateIndex
CREATE INDEX "CostChangeLog_supplierId_createdAt_idx" ON "CostChangeLog"("supplierId", "createdAt");

-- CreateIndex
CREATE INDEX "AdminAlert_resolvedAt_createdAt_idx" ON "AdminAlert"("resolvedAt", "createdAt");

-- CreateIndex
CREATE INDEX "AdminAlert_entity_entityId_type_idx" ON "AdminAlert"("entity", "entityId", "type");

-- AddForeignKey
ALTER TABLE "Fulfillment" ADD CONSTRAINT "Fulfillment_orderLineId_fkey" FOREIGN KEY ("orderLineId") REFERENCES "OrderLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Fulfillment" ADD CONSTRAINT "Fulfillment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualTask" ADD CONSTRAINT "ManualTask_orderLineId_fkey" FOREIGN KEY ("orderLineId") REFERENCES "OrderLine"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManualTask" ADD CONSTRAINT "ManualTask_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "CmsUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostChangeLog" ADD CONSTRAINT "CostChangeLog_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "Sku"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CostChangeLog" ADD CONSTRAINT "CostChangeLog_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

