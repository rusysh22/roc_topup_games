-- CreateEnum
CREATE TYPE "PaymentGroup" AS ENUM ('QRIS', 'EWALLET', 'VA', 'RETAIL');

-- CreateEnum
CREATE TYPE "FeePaidBy" AS ENUM ('BUYER', 'STORE');

-- CreateTable
CREATE TABLE "PaymentMethod" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "group" "PaymentGroup" NOT NULL,
    "gateway" TEXT NOT NULL,
    "nameId" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL DEFAULT '',
    "logoKey" TEXT,
    "feeFlat" BIGINT NOT NULL DEFAULT 0,
    "feeBp" INTEGER NOT NULL DEFAULT 0,
    "feePaidBy" "FeePaidBy" NOT NULL DEFAULT 'BUYER',
    "minAmount" BIGINT NOT NULL DEFAULT 0,
    "maxAmount" BIGINT NOT NULL DEFAULT 0,
    "expiryMinutes" INTEGER NOT NULL DEFAULT 60,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PaymentMethod_code_key" ON "PaymentMethod"("code");

-- CreateIndex
CREATE INDEX "PaymentMethod_active_group_sortOrder_idx" ON "PaymentMethod"("active", "group", "sortOrder");

-- Guard uang (04 DO-2): biaya & batas tidak negatif, feeBp maks 100%, maxAmount 0 = tanpa batas.
ALTER TABLE "PaymentMethod"
  ADD CONSTRAINT "PaymentMethod_fee_check" CHECK ("feeFlat" >= 0 AND "feeBp" >= 0 AND "feeBp" <= 10000),
  ADD CONSTRAINT "PaymentMethod_amount_check" CHECK ("minAmount" >= 0 AND "maxAmount" >= 0 AND ("maxAmount" = 0 OR "maxAmount" >= "minAmount")),
  ADD CONSTRAINT "PaymentMethod_expiry_check" CHECK ("expiryMinutes" > 0);
