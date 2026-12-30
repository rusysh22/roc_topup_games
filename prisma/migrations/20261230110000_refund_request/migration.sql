-- D-068: pengajuan refund pembeli + template notifikasinya.
-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('REQUESTED', 'REVIEWING', 'APPROVED', 'REFUNDED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RefundReason" AS ENUM ('NOT_RECEIVED', 'PARTIAL', 'WRONG_ID', 'TOO_LONG', 'OTHER');

-- CreateEnum
CREATE TYPE "RefundDestination" AS ENUM ('BALANCE', 'TRANSFER');

-- CreateTable
CREATE TABLE "RefundRequest" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "userId" TEXT,
    "status" "RefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" "RefundReason" NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "evidenceKey" TEXT,
    "amount" BIGINT NOT NULL,
    "destination" "RefundDestination" NOT NULL,
    "payoutChannel" TEXT NOT NULL DEFAULT '',
    "payoutName" TEXT NOT NULL DEFAULT '',
    "payoutNumber" TEXT NOT NULL DEFAULT '',
    "reviewNote" TEXT NOT NULL DEFAULT '',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "paidById" TEXT,
    "proofKey" TEXT,
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RefundRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RefundRequest_orderId_key" ON "RefundRequest"("orderId");

-- CreateIndex
CREATE INDEX "RefundRequest_status_createdAt_idx" ON "RefundRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RefundRequest_userId_createdAt_idx" ON "RefundRequest"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "CmsUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefundRequest" ADD CONSTRAINT "RefundRequest_paidById_fkey" FOREIGN KEY ("paidById") REFERENCES "CmsUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Template bawaan; tidak menimpa bila sudah ada / sudah diubah Owner.
INSERT INTO "NotificationTemplate" ("id", "event", "channel", "nameId", "nameEn", "subjectId", "subjectEn", "bodyId", "bodyEn", "active", "updatedAt") VALUES
('ntpl_refund_update_wa', 'REFUND_UPDATE', 'WHATSAPP', 'Status refund (WhatsApp)', 'Refund status (WhatsApp)', '', '',
 'Refund pesanan {invoice} ({game} — {item}) sebesar {total}: {status}. {note} Cek statusnya di {payUrl}.',
 'Refund for order {invoice} ({game} — {item}), {total}: {status}. {note} Check the status at {payUrl}.', true, CURRENT_TIMESTAMP),
('ntpl_refund_update_email', 'REFUND_UPDATE', 'EMAIL', 'Status refund (Email)', 'Refund status (Email)', 'Refund {invoice}: {status}', 'Refund {invoice}: {status}',
 E'Refund pesanan {invoice} ({game} — {item}) sebesar {total}: {status}.\n{note}\nDetail: {payUrl}',
 E'Refund for order {invoice} ({game} — {item}), {total}: {status}.\n{note}\nDetails: {payUrl}', true, CURRENT_TIMESTAMP),
('ntpl_refund_update_inapp', 'REFUND_UPDATE', 'IN_APP', 'Status refund (In-App)', 'Refund status (In-App)', 'Refund {invoice}: {status}', 'Refund {invoice}: {status}',
 'Refund {total} untuk {game} ({item}): {status}. {note}',
 'Refund of {total} for {game} ({item}): {status}. {note}', true, CURRENT_TIMESTAMP)
ON CONFLICT ("event", "channel") DO NOTHING;
