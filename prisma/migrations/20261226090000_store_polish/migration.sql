-- Feedback klien Maple (D-046, D-047): ikon & tag kartu nominal, keluarga region game.
ALTER TABLE "Game" ADD COLUMN "regionGroup" TEXT NOT NULL DEFAULT '';
CREATE INDEX "Game_regionGroup_idx" ON "Game"("regionGroup");

ALTER TABLE "SkuGroup" ADD COLUMN "iconPreset" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SkuGroup" ADD COLUMN "iconKey" TEXT;

ALTER TABLE "Sku" ADD COLUMN "tagId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Sku" ADD COLUMN "tagEn" TEXT NOT NULL DEFAULT '';
