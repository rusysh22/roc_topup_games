-- CreateEnum
CREATE TYPE "WalletEntryType" AS ENUM ('TOPUP', 'PURCHASE', 'REFUND', 'ADJUST');

-- CreateEnum
CREATE TYPE "WalletAdjustStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PointEntryType" AS ENUM ('EARN', 'REDEEM', 'EXPIRE', 'ADJUST');

-- CreateEnum
CREATE TYPE "ResellerAppStatus" AS ENUM ('PENDING', 'AWAITING_PAYMENT', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "PaymentGroup" ADD VALUE 'BALANCE';

-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "pointRateBp" INTEGER NOT NULL DEFAULT 100;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "pointsDiscount" BIGINT NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "pointBalance" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "WalletAccount" (
    "userId" TEXT NOT NULL,
    "balance" BIGINT NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WalletAccount_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "WalletEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "WalletEntryType" NOT NULL,
    "amount" BIGINT NOT NULL,
    "balanceAfter" BIGINT NOT NULL,
    "refType" TEXT NOT NULL,
    "refId" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletTopup" (
    "id" TEXT NOT NULL,
    "invoice" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "methodId" TEXT NOT NULL,
    "methodCode" TEXT NOT NULL,
    "gateway" TEXT NOT NULL,
    "gatewayRef" TEXT,
    "amount" BIGINT NOT NULL,
    "fee" BIGINT NOT NULL DEFAULT 0,
    "total" BIGINT NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "qrString" TEXT NOT NULL DEFAULT '',
    "vaNumber" TEXT NOT NULL DEFAULT '',
    "payCode" TEXT NOT NULL DEFAULT '',
    "deeplink" TEXT NOT NULL DEFAULT '',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WalletTopup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletAdjustRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "WalletAdjustStatus" NOT NULL DEFAULT 'PENDING',
    "requestedById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "reviewNote" TEXT NOT NULL DEFAULT '',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WalletAdjustRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PointEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "PointEntryType" NOT NULL,
    "points" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "refType" TEXT NOT NULL,
    "refId" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PointEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResellerApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "feeAmount" BIGINT NOT NULL DEFAULT 0,
    "status" "ResellerAppStatus" NOT NULL DEFAULT 'PENDING',
    "note" TEXT NOT NULL DEFAULT '',
    "invoice" TEXT,
    "gateway" TEXT,
    "gatewayRef" TEXT,
    "qrString" TEXT NOT NULL DEFAULT '',
    "vaNumber" TEXT NOT NULL DEFAULT '',
    "payCode" TEXT NOT NULL DEFAULT '',
    "deeplink" TEXT NOT NULL DEFAULT '',
    "expiresAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "reviewNote" TEXT NOT NULL DEFAULT '',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ResellerApplication_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WalletEntry_userId_createdAt_idx" ON "WalletEntry"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WalletEntry_userId_refType_refId_type_key" ON "WalletEntry"("userId", "refType", "refId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "WalletTopup_invoice_key" ON "WalletTopup"("invoice");

-- CreateIndex
CREATE UNIQUE INDEX "WalletTopup_gatewayRef_key" ON "WalletTopup"("gatewayRef");

-- CreateIndex
CREATE INDEX "WalletTopup_userId_createdAt_idx" ON "WalletTopup"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "WalletTopup_status_expiresAt_idx" ON "WalletTopup"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "WalletAdjustRequest_status_createdAt_idx" ON "WalletAdjustRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "WalletAdjustRequest_userId_createdAt_idx" ON "WalletAdjustRequest"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PointEntry_userId_createdAt_idx" ON "PointEntry"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PointEntry_type_expiresAt_idx" ON "PointEntry"("type", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PointEntry_userId_refType_refId_type_key" ON "PointEntry"("userId", "refType", "refId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "ResellerApplication_invoice_key" ON "ResellerApplication"("invoice");

-- CreateIndex
CREATE UNIQUE INDEX "ResellerApplication_gatewayRef_key" ON "ResellerApplication"("gatewayRef");

-- CreateIndex
CREATE INDEX "ResellerApplication_userId_createdAt_idx" ON "ResellerApplication"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ResellerApplication_status_createdAt_idx" ON "ResellerApplication"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "WalletAccount" ADD CONSTRAINT "WalletAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTopup" ADD CONSTRAINT "WalletTopup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTopup" ADD CONSTRAINT "WalletTopup_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "PaymentMethod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletAdjustRequest" ADD CONSTRAINT "WalletAdjustRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletAdjustRequest" ADD CONSTRAINT "WalletAdjustRequest_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "CmsUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletAdjustRequest" ADD CONSTRAINT "WalletAdjustRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "CmsUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PointEntry" ADD CONSTRAINT "PointEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResellerApplication" ADD CONSTRAINT "ResellerApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResellerApplication" ADD CONSTRAINT "ResellerApplication_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "CmsUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Saldo & poin tidak boleh negatif; ledger append-only ditolak UPDATE/DELETE/TRUNCATE di level DB.
ALTER TABLE "WalletAccount" ADD CONSTRAINT "WalletAccount_balance_nonneg" CHECK ("balance" >= 0);
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_amount_nonzero" CHECK ("amount" <> 0);
ALTER TABLE "WalletEntry" ADD CONSTRAINT "WalletEntry_balanceAfter_nonneg" CHECK ("balanceAfter" >= 0);
ALTER TABLE "User" ADD CONSTRAINT "User_pointBalance_nonneg" CHECK ("pointBalance" >= 0);

CREATE TRIGGER wallet_entry_no_update_delete
  BEFORE UPDATE OR DELETE ON "WalletEntry"
  FOR EACH ROW EXECUTE FUNCTION rd_reject_mutation();

CREATE TRIGGER wallet_entry_no_truncate
  BEFORE TRUNCATE ON "WalletEntry"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_reject_mutation();

CREATE TRIGGER point_entry_no_update_delete
  BEFORE UPDATE OR DELETE ON "PointEntry"
  FOR EACH ROW EXECUTE FUNCTION rd_reject_mutation();

CREATE TRIGGER point_entry_no_truncate
  BEFORE TRUNCATE ON "PointEntry"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_reject_mutation();
