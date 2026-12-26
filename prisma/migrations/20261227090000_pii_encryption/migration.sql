-- Feedback R12: nomor HP terenkripsi (AES-256-GCM di aplikasi) + sidik HMAC untuk pencarian persis.
-- Data lama dienkripsi oleh `npm run db:encrypt-pii` (aplikasi juga tetap bisa membaca nilai polos).
ALTER TABLE "User" ADD COLUMN "phoneHash" TEXT NOT NULL DEFAULT '';
CREATE INDEX "User_phoneHash_idx" ON "User"("phoneHash");

ALTER TABLE "Order" ADD COLUMN "phoneHash" TEXT NOT NULL DEFAULT '';
CREATE INDEX "Order_phoneHash_idx" ON "Order"("phoneHash");
