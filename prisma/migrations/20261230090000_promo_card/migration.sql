-- D-065: kartu promo bergambar + pilihan tampilkan sisa stok (default ya).
ALTER TABLE "PromoCode" ADD COLUMN "imageKey" TEXT;
ALTER TABLE "PromoCode" ADD COLUMN "showStock" BOOLEAN NOT NULL DEFAULT true;
