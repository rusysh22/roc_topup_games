-- D-065: hitung mundur di kartu promo hanya tampil bila diaktifkan admin.
ALTER TABLE "PromoCode" ADD COLUMN "showCountdown" BOOLEAN NOT NULL DEFAULT false;
