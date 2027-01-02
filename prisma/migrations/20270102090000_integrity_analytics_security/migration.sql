-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "paidAmount" BIGINT;

-- CreateTable
CREATE TABLE "IntegritySeal" (
    "seq" SERIAL NOT NULL,
    "source" TEXT NOT NULL,
    "rowId" TEXT NOT NULL,
    "rowHash" TEXT NOT NULL,
    "prevHash" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegritySeal_pkey" PRIMARY KEY ("seq")
);

-- CreateTable
CREATE TABLE "IntegrityCheck" (
    "id" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "scanned" INTEGER NOT NULL,
    "issueCount" INTEGER NOT NULL DEFAULT 0,
    "issues" JSONB NOT NULL,
    "headSeq" INTEGER NOT NULL DEFAULT 0,
    "headHash" TEXT NOT NULL DEFAULT '',
    "actor" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrityCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PageView" (
    "id" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT '',
    "device" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PageView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "severity" "AlertSeverity" NOT NULL,
    "ip" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "method" TEXT NOT NULL DEFAULT '',
    "userAgent" TEXT NOT NULL DEFAULT '',
    "detail" TEXT NOT NULL DEFAULT '',
    "hour" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "firstSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeen" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SecurityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IntegritySeal_prevHash_key" ON "IntegritySeal"("prevHash");

-- CreateIndex
CREATE UNIQUE INDEX "IntegritySeal_hash_key" ON "IntegritySeal"("hash");

-- CreateIndex
CREATE UNIQUE INDEX "IntegritySeal_source_rowId_key" ON "IntegritySeal"("source", "rowId");

-- CreateIndex
CREATE INDEX "IntegrityCheck_finishedAt_idx" ON "IntegrityCheck"("finishedAt");

-- CreateIndex
CREATE INDEX "PageView_createdAt_idx" ON "PageView"("createdAt");

-- CreateIndex
CREATE INDEX "PageView_kind_createdAt_idx" ON "PageView"("kind", "createdAt");

-- CreateIndex
CREATE INDEX "SecurityEvent_lastSeen_idx" ON "SecurityEvent"("lastSeen");

-- CreateIndex
CREATE INDEX "SecurityEvent_ip_lastSeen_idx" ON "SecurityEvent"("ip", "lastSeen");

-- CreateIndex
CREATE UNIQUE INDEX "SecurityEvent_type_ip_path_hour_key" ON "SecurityEvent"("type", "ip", "path", "hour");


-- ---------------------------------------------------------------------------
-- Isi `paidAmount` data lama: nominal dari peristiwa "jumlah tidak cocok" bila ada,
-- selain itu sama dengan tagihan (pembayaran pas).
UPDATE "Payment" p
SET "paidAmount" = COALESCE(
  (
    SELECT (e."data"->>'paid')::bigint
    FROM "OrderEvent" e
    WHERE e."orderId" = p."orderId"
      AND e."type" = 'PAYMENT_MISMATCH'
      AND e."data"->>'paid' ~ '^[0-9]+$'
    ORDER BY e."createdAt" DESC
    LIMIT 1
  ),
  p."amount"
)
WHERE p."status" = 'PAID';

-- ---------------------------------------------------------------------------
-- Kunci data keuangan di database (D-076). Berlaku untuk semua koneksi, termasuk
-- perintah SQL manual: baris tidak bisa dihapus dan nominalnya tidak bisa diubah.

CREATE OR REPLACE FUNCTION rd_guard_order() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'Pesanan tidak boleh dihapus';
  END IF;
  IF (OLD."id", OLD."invoice", OLD."subtotal", OLD."fee", OLD."promoDiscount", OLD."pointsUsed",
      OLD."pointsDiscount", OLD."total", OLD."tier", OLD."idempotencyKey", OLD."channel", OLD."createdAt")
     IS DISTINCT FROM
     (NEW."id", NEW."invoice", NEW."subtotal", NEW."fee", NEW."promoDiscount", NEW."pointsUsed",
      NEW."pointsDiscount", NEW."total", NEW."tier", NEW."idempotencyKey", NEW."channel", NEW."createdAt") THEN
    RAISE EXCEPTION 'Nominal dan identitas pesanan terkunci sejak dibuat';
  END IF;
  -- Kepemilikan boleh dilepas (akun dihapus), tidak boleh dipindah ke akun lain.
  IF NEW."userId" IS DISTINCT FROM OLD."userId" AND NEW."userId" IS NOT NULL THEN
    RAISE EXCEPTION 'Pemilik pesanan tidak boleh dipindah';
  END IF;
  IF OLD."status" IN ('EXPIRED', 'CANCELLED', 'REFUNDED') AND NEW."status" <> OLD."status" THEN
    RAISE EXCEPTION 'Status akhir pesanan tidak boleh diubah';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER order_guard BEFORE UPDATE OR DELETE ON "Order"
  FOR EACH ROW EXECUTE FUNCTION rd_guard_order();
CREATE TRIGGER order_guard_truncate BEFORE TRUNCATE ON "Order"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_guard_order();

CREATE OR REPLACE FUNCTION rd_guard_order_line() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'Isi pesanan tidak boleh dihapus';
  END IF;
  IF (OLD."orderId", OLD."skuId", OLD."gameId", OLD."qty", OLD."unitPrice", OLD."costPrice", OLD."accountData")
     IS DISTINCT FROM
     (NEW."orderId", NEW."skuId", NEW."gameId", NEW."qty", NEW."unitPrice", NEW."costPrice", NEW."accountData") THEN
    RAISE EXCEPTION 'Isi pesanan terkunci sejak dibuat';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER order_line_guard BEFORE UPDATE OR DELETE ON "OrderLine"
  FOR EACH ROW EXECUTE FUNCTION rd_guard_order_line();
CREATE TRIGGER order_line_guard_truncate BEFORE TRUNCATE ON "OrderLine"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_guard_order_line();

CREATE OR REPLACE FUNCTION rd_guard_payment() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'Pembayaran tidak boleh dihapus';
  END IF;
  IF (OLD."orderId", OLD."amount", OLD."methodId", OLD."gateway", OLD."createdAt")
     IS DISTINCT FROM
     (NEW."orderId", NEW."amount", NEW."methodId", NEW."gateway", NEW."createdAt") THEN
    RAISE EXCEPTION 'Nominal tagihan terkunci sejak dibuat';
  END IF;
  IF OLD."gatewayRef" IS NOT NULL AND NEW."gatewayRef" IS DISTINCT FROM OLD."gatewayRef" THEN
    RAISE EXCEPTION 'Referensi pembayaran tidak boleh diubah';
  END IF;
  IF OLD."status" = 'PAID' AND
     (OLD."status", OLD."paidAmount", OLD."paidAt")
     IS DISTINCT FROM
     (NEW."status", NEW."paidAmount", NEW."paidAt") THEN
    RAISE EXCEPTION 'Pembayaran lunas tidak boleh diubah';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payment_guard BEFORE UPDATE OR DELETE ON "Payment"
  FOR EACH ROW EXECUTE FUNCTION rd_guard_payment();
CREATE TRIGGER payment_guard_truncate BEFORE TRUNCATE ON "Payment"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_guard_payment();

CREATE OR REPLACE FUNCTION rd_guard_topup() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'Isi saldo tidak boleh dihapus';
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD."status" = 'PAID' THEN
      RAISE EXCEPTION 'Isi saldo lunas tidak boleh dihapus';
    END IF;
    RETURN OLD;
  END IF;
  IF (OLD."userId", OLD."invoice", OLD."amount", OLD."fee", OLD."total")
     IS DISTINCT FROM
     (NEW."userId", NEW."invoice", NEW."amount", NEW."fee", NEW."total") THEN
    RAISE EXCEPTION 'Nominal isi saldo terkunci sejak dibuat';
  END IF;
  IF OLD."status" = 'PAID' AND NEW."status" <> 'PAID' THEN
    RAISE EXCEPTION 'Isi saldo lunas tidak boleh diubah';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER wallet_topup_guard BEFORE UPDATE OR DELETE ON "WalletTopup"
  FOR EACH ROW EXECUTE FUNCTION rd_guard_topup();
CREATE TRIGGER wallet_topup_guard_truncate BEFORE TRUNCATE ON "WalletTopup"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_guard_topup();

-- Kiriman gateway/supplier: catatan masuk tidak bisa dihapus; hasil ditulis sekali.
CREATE OR REPLACE FUNCTION rd_guard_webhook() RETURNS trigger AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'Catatan webhook tidak boleh dihapus';
  END IF;
  IF OLD."processedAt" IS NOT NULL OR
     (OLD."source", OLD."eventId", OLD."receivedAt")
     IS DISTINCT FROM
     (NEW."source", NEW."eventId", NEW."receivedAt") THEN
    RAISE EXCEPTION 'Catatan webhook tidak boleh diubah';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER webhook_event_guard BEFORE UPDATE OR DELETE ON "WebhookEvent"
  FOR EACH ROW EXECUTE FUNCTION rd_guard_webhook();
CREATE TRIGGER webhook_event_guard_truncate BEFORE TRUNCATE ON "WebhookEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_guard_webhook();

-- Segel & hasil pemeriksaan: hanya boleh ditambah.
CREATE TRIGGER integrity_seal_append_only BEFORE UPDATE OR DELETE ON "IntegritySeal"
  FOR EACH ROW EXECUTE FUNCTION rd_reject_mutation();
CREATE TRIGGER integrity_seal_no_truncate BEFORE TRUNCATE ON "IntegritySeal"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_reject_mutation();
CREATE TRIGGER integrity_check_append_only BEFORE UPDATE OR DELETE ON "IntegrityCheck"
  FOR EACH ROW EXECUTE FUNCTION rd_reject_mutation();
CREATE TRIGGER integrity_check_no_truncate BEFORE TRUNCATE ON "IntegrityCheck"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_reject_mutation();

-- Riwayat serangan: hitungan hanya bisa naik, dan baru boleh dibersihkan setelah 90 hari.
CREATE OR REPLACE FUNCTION rd_guard_security_event() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'Riwayat keamanan tidak boleh dikosongkan';
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD."lastSeen" > now() - interval '90 days' THEN
      RAISE EXCEPTION 'Riwayat keamanan 90 hari terakhir tidak boleh dihapus';
    END IF;
    RETURN OLD;
  END IF;
  IF (OLD."id", OLD."type", OLD."ip", OLD."path", OLD."hour", OLD."firstSeen")
     IS DISTINCT FROM
     (NEW."id", NEW."type", NEW."ip", NEW."path", NEW."hour", NEW."firstSeen")
     OR NEW."count" < OLD."count" OR NEW."lastSeen" < OLD."lastSeen" THEN
    RAISE EXCEPTION 'Riwayat keamanan tidak boleh diubah';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER security_event_guard BEFORE UPDATE OR DELETE ON "SecurityEvent"
  FOR EACH ROW EXECUTE FUNCTION rd_guard_security_event();
CREATE TRIGGER security_event_guard_truncate BEFORE TRUNCATE ON "SecurityEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION rd_guard_security_event();
