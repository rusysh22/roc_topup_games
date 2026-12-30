-- D-054: akun internal; pesanannya tidak dihitung omzet.
ALTER TABLE "User" ADD COLUMN "internal" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN "internal" BOOLEAN NOT NULL DEFAULT false;
-- D-055: game login — data login dikirim lewat WhatsApp admin, tidak disimpan.
ALTER TABLE "Game" ADD COLUMN "loginViaWhatsapp" BOOLEAN NOT NULL DEFAULT false;
-- D-056: batas beli mingguan & promo yang sengaja di bawah modal.
ALTER TABLE "Sku" ADD COLUMN "weeklyLimit" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Sku" ADD COLUMN "allowBelowCost" BOOLEAN NOT NULL DEFAULT false;
