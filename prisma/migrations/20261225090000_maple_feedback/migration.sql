-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "noticeImageKey" TEXT;

-- AlterTable
ALTER TABLE "SkuGroup" ADD COLUMN     "noticeActive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "noticeEn" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "noticeId" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "noticeImageKey" TEXT,
ADD COLUMN     "noticeTitleEn" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "noticeTitleId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "displayUsername" TEXT,
ADD COLUMN     "username" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
