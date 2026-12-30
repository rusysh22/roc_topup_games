-- D-049: SKU yang sudah ada mendapat harga SILVER & GOLD = harga MEMBER (tidak ada diskon baru
-- yang muncul tanpa diputuskan admin; urutan tier tetap sah).
INSERT INTO "SkuPrice" ("skuId", "tier", "price", "markupBp", "markupFlat", "updatedAt")
SELECT p."skuId", t."tier"::"PriceTier", p."price", p."markupBp", p."markupFlat", CURRENT_TIMESTAMP
FROM "SkuPrice" p
CROSS JOIN (VALUES ('SILVER'), ('GOLD')) AS t("tier")
WHERE p."tier" = 'MEMBER'
ON CONFLICT ("skuId", "tier") DO NOTHING;

-- Cakupan promo menyimpan nama tier di JSON.
UPDATE "PromoCode"
SET "scope" = jsonb_set(
  "scope", '{tiers}',
  (SELECT jsonb_agg(CASE WHEN e = '"RESELLER"'::jsonb THEN '"PRO"'::jsonb ELSE e END)
   FROM jsonb_array_elements("scope"->'tiers') AS e)
)
WHERE jsonb_typeof("scope"->'tiers') = 'array' AND "scope"->'tiers' @> '["RESELLER"]'::jsonb;

-- D-051: saran PIN & 2FA setelah masuk; terisi saat pengguna menutup/melewati saran.
ALTER TABLE "User" ADD COLUMN "securityPromptAt" TIMESTAMP(3);
