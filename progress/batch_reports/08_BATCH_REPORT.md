# Batch 08 — Promo, flash sale, konten

| | |
|---|---|
| Tanggal | 2026-12-19 |
| Status | ✅ Selesai |
| Branch / commit | `master` |

## Tujuan

Menghadirkan sistem kode promo (`PromoCode`, `PromoRedemption`) dan flash sale (`FlashSale`) dengan reservasi kuota atomik dan pengembalian kuota idempoten saat pesanan kedaluwarsa/refund, pencarian instan & toleran salah ketik (`SearchAlias`, `/api/search`, `/[locale]/search`, `/[locale]/games`), halaman konten statis (`CmsPage`), pusat bantuan (`Faq`, `/[locale]/help`), strip pengumuman & teks SEO/footer dari CMS, serta modul CMS **Promosi**, **Konten**, dan **Katalog › Alias pencarian**.

## Implemented

- [x] Skema & migrasi Prisma (`20261219220000_promo_flash_content`): enum `PromoType`, `PromoRedemptionStatus`; model `PromoCode`, `PromoRedemption`, `FlashSale`, `CmsPage`, `Faq`, `Announcement`, `SearchAlias`; relasi pada `Game` dan `Sku`; kolom `Order.promoCodeId`, `Order.flashSaleId`, `Order.flashSaleReleased`; constraint `CHECK` non-negatif & `FlashSale.sold <= quota`.
- [x] Seed dev (`prisma/seed-dev.ts`): alias pencarian (`ml`, `mlbb`, `al`, `sr`, `mq`, `nd`, `pk`), halaman statis aktif (`about`, `terms`, `privacy`), 3 FAQ awal, pengaturan konten (`content.homeSeo`, `content.footer`, `content.contactCs`), serta kode promo publik `HEMAT10` (10% maks Rp 5.000, min. Rp 15.000, non-flash-sale).
- [x] Layanan Promo & Flash Sale (`apps/web/src/lib/checkout/totals.ts`, `apps/web/src/server/promo/{promo,flash-sale}.ts`):
  - `computePromoDiscount()`, `validateAndQuotePromo()` (mendukung semua aturan PRD §7.7: `PERCENT`/`FLAT`, `maxDiscount`, `minSubtotal`, `quotaTotal`, `quotaPerUser`, jadwal `startsAt`/`endsAt`, cakupan `categoryIds`/`gameIds`/`skuIds`/`methodCodes`/`tiers`, `newUserOnly`, `allowWithFlashSale`).
  - `reservePromoTx()` (`FOR UPDATE` row lock + kuota atomik + `PromoRedemption`), `reserveFlashSaleTx()` (update kondisional `"sold" < "quota"`), `markPromoUsedTx()`, dan `releasePromoAndFlashSaleTx()` (pelepasan idempoten promo & flash sale lewat flag `flashSaleReleased`).
  - Integrasi penuh dengan `server/orders/{create,webhook,jobs}.ts`, `server/wallet/refund.ts`, dan `POST /api/promo/check`.
- [x] Pencarian Instan & Storefront Konten:
  - `server/catalog/{search,product,storefront}.ts` dan `GET /api/search`: pencocokan `SearchAlias` dan jarak Levenshtein toleran typo, harga coret flash sale per item (`compareAtPrice`), serta pengumuman/SEO beranda.
  - Header & Footer (`site-header.tsx`, `site-footer.tsx`): dropdown pencarian instan 200ms (`H10`, maks 8 hasil + navigasi keyboard + toggle mobile) dan catatan footer dari CMS.
  - Beranda & Checkout (`page.tsx`, `home-sections.tsx`, `seo-text.tsx`, `checkout/{checkout,item-grid,order-summary,confirm-dialog}.tsx`): `AnnouncementBar`, `FlashSale` (`H3`/`H4`) saat aktif, `SeoText` (`HOME-08` 3 baris), langkah promo live (chip publik + pesan error spesifik), dan label `Flash` + harga coret pada item.
  - Rute publik baru: `/[locale]/promo`, `/[locale]/games` (`GamesDirectory` filter kategori, urutkan, muat lebih banyak), `/[locale]/search`, `/[locale]/help`, `/[locale]/page/[slug]`, serta `/about`, `/terms`, `/privacy`, `/faq`, `/contact`.
- [x] Modul CMS (`server/cms/{promos,content}.ts`, `modules.ts`, `/api/cms/export/[resource]`, `audit-log.ts`, `record-history.tsx`):
  - **Promosi** (`promos.manage`): Kode promo (`/cms/promotions/promos`), Wizard Flash sale 3 langkah (`/cms/promotions/flash-sales/new`), Pengumuman (`/cms/promotions/announcements`), Banner, + ekspor CSV & riwayat audit.
  - **Konten** (`content.manage`): Halaman (`/cms/content/pages`), FAQ (`/cms/content/faqs`), Pengaturan SEO/footer/CS (`/cms/content/settings`).
  - **Katalog › Alias pencarian** (`/cms/catalog/aliases`, `catalog.manage`).

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261219220000_promo_flash_content/migration.sql`, `prisma/seed-dev.ts`
- `apps/web/src/lib/checkout/totals.ts`, `apps/web/src/server/promo/{promo,flash-sale}.ts`, `apps/web/src/server/content/service.ts`
- `apps/web/src/server/catalog/{search,product,storefront}.ts`, `apps/web/src/server/orders/{create,webhook,jobs}.ts`, `apps/web/src/server/wallet/refund.ts`
- `apps/web/src/server/cms/{promos,content}.ts`, `apps/web/src/app/api/{promo/check,search,cms/export/[resource]}/route.ts`
- `apps/web/src/components/layout/{site-header,site-footer,modules}.ts`, `apps/web/src/components/cms/record-history.tsx`
- `apps/web/src/components/store/{home-sections,seo-text,games-directory,help-view,static-page-view}.tsx`
- `apps/web/src/components/store/checkout/{checkout,item-grid,order-summary,confirm-dialog}.tsx`
- `apps/web/src/app/[locale]/(store)/{page,promo/page,games/page,search/page,help/page,page/[slug]/page,about/page,terms/page,privacy/page,faq/page,contact/page,topup/[slug]/page}.tsx`
- `apps/web/src/app/[locale]/cms/(app)/{promotions/promos/**,promotions/flash-sales/**,promotions/announcements/**,content/pages/**,content/faqs/**,content/settings/**,catalog/aliases/**,settings/audit/page.tsx}`
- `apps/web/src/i18n/{codes,fields}.ts`, `apps/web/src/i18n/messages/{id,en,checkout-id,checkout-en,cms-id,cms-en}.ts`
- `tests/unit/promo-flash.test.ts`, `tests/integration/promo-flash.test.ts`, `tests/e2e/{promo-flash-content,topup}.spec.ts`

## Verification

| Check | Hasil | Scope & catatan |
|---|---|---|
| `npm run format:check` | ✅ Lolos | Setelah normalisasi akhir Prettier |
| `npm run lint` | ✅ Lolos | Zero warning/error |
| `npm run typecheck` | ✅ Lolos | `@rd/web` & `@rd/worker` |
| `npm test` | ✅ 130/130 | 12 file Vitest (`promo-flash.test.ts`, `design-guard`, `i18n`, dll.) |
| `npm run test:integration` | ✅ 54/54 | 6 suite (`promo-flash.test.ts`: 5 test konkurensi kuota promo/flash, release idempoten, PRD §7.7, alias/typo & RBAC) |
| `npm run build` | ✅ Lolos | Next 16 production build (`next-env.d.ts` dikembalikan bersih) |
| `npx playwright test` (`PW_WORKERS=1`) | ✅ 197/198 (+1 skip by design) | Desktop `1440×900` + Mobile `390×844` + Axe WCAG 2.1 AA; screenshot QA `design/screenshots/08-*.png` |
| HTTP `/api/health` & `/id` | ✅ 200 OK | Dev server berjalan di `http://localhost:3000` |
