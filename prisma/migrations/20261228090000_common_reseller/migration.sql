-- D-053: level tinggal dua. COMMON = harga member lama (tamu & pengguna terdaftar),
-- RESELLER = harga Pro lama (akun Gold & Pro lama).
CREATE TYPE "PriceTier_new" AS ENUM ('COMMON', 'RESELLER');

-- Satu harga per level baru: MEMBER menang untuk COMMON, PRO menang untuk RESELLER.
DELETE FROM "SkuPrice" p
USING (
  SELECT "skuId", "tier",
    ROW_NUMBER() OVER (
      PARTITION BY "skuId", "tier"::text IN ('GOLD', 'PRO')
      ORDER BY array_position(ARRAY['MEMBER', 'PUBLIC', 'SILVER', 'PRO', 'GOLD'], "tier"::text)
    ) AS rn
  FROM "SkuPrice"
) r
WHERE p."skuId" = r."skuId" AND p."tier" = r."tier" AND r.rn > 1;

ALTER TABLE "SkuPrice" ALTER COLUMN "tier" TYPE "PriceTier_new"
  USING (CASE WHEN "tier"::text IN ('GOLD', 'PRO') THEN 'RESELLER' ELSE 'COMMON' END::"PriceTier_new");

ALTER TABLE "User" ALTER COLUMN "tier" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "tier" TYPE "PriceTier_new"
  USING (CASE WHEN "tier"::text IN ('GOLD', 'PRO') THEN 'RESELLER' ELSE 'COMMON' END::"PriceTier_new");
ALTER TABLE "User" ALTER COLUMN "tier" SET DEFAULT 'COMMON';

ALTER TABLE "Order" ALTER COLUMN "tier" DROP DEFAULT;
ALTER TABLE "Order" ALTER COLUMN "tier" TYPE "PriceTier_new"
  USING (CASE WHEN "tier"::text IN ('GOLD', 'PRO') THEN 'RESELLER' ELSE 'COMMON' END::"PriceTier_new");
ALTER TABLE "Order" ALTER COLUMN "tier" SET DEFAULT 'COMMON';

DROP TYPE "PriceTier";
ALTER TYPE "PriceTier_new" RENAME TO "PriceTier";

-- Cakupan promo menyimpan nama level di JSON.
UPDATE "PromoCode"
SET "scope" = jsonb_set(
  "scope", '{tiers}',
  (SELECT jsonb_agg(DISTINCT CASE WHEN e IN ('GOLD', 'PRO', 'RESELLER') THEN 'RESELLER' ELSE 'COMMON' END)
   FROM jsonb_array_elements_text("scope"->'tiers') AS e)
)
WHERE jsonb_typeof("scope"->'tiers') = 'array' AND jsonb_array_length("scope"->'tiers') > 0;
