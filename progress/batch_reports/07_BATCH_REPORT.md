# Batch 07 — Saldo, poin, tier, reseller

| | |
|---|---|
| Tanggal | 2026-12-19 |
| Status | ✅ Selesai |
| Branch / commit | `master` |

## Tujuan

Membangun buku besar dompet & poin append-only (`WalletAccount`, `WalletEntry`, `PointEntry`, `WalletTopup`, `WalletAdjustRequest`, `ResellerApplication`) dengan row lock (`FOR UPDATE`), trigger penolak mutasi (`rd_reject_mutation()`), pembayaran memakai **Saldo Rusydani**, auto-refund order `FAILED` ke saldo akun + refund CMS (`orders.refundBalance` dengan batas CS, `orders.refundManual`), penyesuaian saldo dua tahap (`OPS`/`FINANCE`/`OWNER` → persetujuan `OWNER`), perolehan & penukaran poin (maks 50% subtotal, kedaluwarsa FIFO 12 bulan), penetapan tier harga otomatis (`PUBLIC` / `MEMBER` / `RESELLER`), alur aktivasi Reseller (`FEE` & `MANUAL`), serta memuat aset `static/img/` ke media storage toko untuk kartu game dan banner promo beranda.

## Implemented

- [x] Skema & migrasi Prisma (`20261219160000_wallet_points_reseller`): enum `PaymentGroup.BALANCE`, `WalletEntryType`, `WalletAdjustStatus`, `PointEntryType`, `ResellerAppStatus`; kolom `Category.pointRateBp`, `User.pointBalance`, `Order.pointsDiscount`; model `WalletAccount`, `WalletEntry`, `WalletTopup`, `WalletAdjustRequest`, `PointEntry`, `ResellerApplication`; constraint `CHECK` non-negatif & trigger append-only `BEFORE UPDATE OR DELETE / TRUNCATE` memanggil `rd_reject_mutation()` pada `"WalletEntry"` dan `"PointEntry"`.
- [x] Aset & seed dev (`prisma/seed-dev.ts`, `hero-banner.tsx`):
  - Menyalin 10 sampul game & 3 banner promo dari `static/img/` ke `.data/media/{games,banners}/seed<hash>.<ext>` (sesuai pola `KEY_PATTERN`) serta menautkannya ke `Game.coverKey` dan `Banner.imageKey`.
  - Menambahkan metode bayar `BALANCE` (`group: BALANCE`, `gateway: INTERNAL_WALLET`, `feePaidBy: STORE`) dan setting default Batch 07 (`wallet.*`, `points.*`, `reseller.*`).
  - Menambahkan scrim gelap (`bg-[var(--overlay)]`) pada `HeroBanner` saat banner memiliki gambar agar teks promo kontras & terbaca.
- [x] Layanan dompet, poin, pengaturan & reseller (`apps/web/src/server/*`):
  - `server/settings.ts`: `getStoreSettings(client = db)` & `updateBatch07Settings()` — menerima instance transaksi `tx` agar pemanggilan dari dalam `$transaction` aman pada `DATABASE_POOL_MAX=1`.
  - `server/wallet/{ledger,topup,refund}.ts`: `postWalletEntry()` ber-row lock `FOR UPDATE`, `createWalletTopup()`, `applyWalletTopupWebhookTx()`, `requestWalletAdjustment()` / `reviewWalletAdjustment()` (anti self-approval bila ada Owner lain), `maybeAutoRefundFailedOrder()`, `refundOrderToBalance()` (dengan `csRefundThreshold` untuk peran CS), dan `refundOrderManual()`.
  - `server/points/ledger.ts`: `postPointEntry()`, `earnPointsForOrder()`, `releaseOrderPoints()`, `expireDuePointsForUserTx()`, `expireDuePoints()` (FIFO atas sisa tiap batch `EARN`).
  - `server/reseller/service.ts`: `applyForReseller()` (mode `FEE` via saldo/gateway dan mode `MANUAL`), `applyResellerWebhookTx()`, `reviewResellerApplication()`.
- [x] Integrasi order, webhook, fulfillment & worker:
  - `server/auth.ts`: akun pendaftar baru default ber-tier `MEMBER`.
  - `server/orders/{create,webhook,jobs,queries}.ts`, `fulfillment/engine.ts`, `cms/fulfillment-actions.ts`: baca `tier` aktual dari DB, dukung redeem `pointsUsed`, checkout atomik `BALANCE` (`PAID` + `OutboxJob`), release poin pada `CANCELLED`/`EXPIRED`/`FAILED`, earn poin pada `SUCCESS`, auto-refund pada `FAILED`, jadwal cron `expire-points` (`0 2 * * *`) di `/api/internal/jobs` & `@rd/worker`.
- [x] UI Storefront & Akun:
  - Checkout (`/topup/[slug]`, `checkout.tsx`, `payment-groups.tsx`, `order-summary.tsx`, `confirm-dialog.tsx`): tampilkan tier harga sesuai akun masuk, grup `Saldo Rusydani` (wajib terverifikasi & cukup), toggle `"Pakai poin"` dengan potongan dinamis, penanganan `409 INSUFFICIENT_BALANCE`; fallback `cheapest` mengabaikan `BALANCE` saat tamu/saldo kurang.
  - Halaman status order (`order-view.tsx`): animasi `+X poin` (`float-up`, `P9`) saat `SUCCESS` dan rincian potongan poin.
  - Dashboard `/account` (`layout.tsx`, `page.tsx`, `orders/page.tsx`, `balance/page.tsx`, `points/page.tsx`, `reseller/page.tsx`, `balance-panel.tsx`, `reseller-panel.tsx`, API `/api/account/balance/{topup,topup/simulate,export}`, `/api/account/reseller`): `<RollingNumber />` saldo (`A1`), top-up + simulator sandbox, filter mutasi + ekspor CSV aman formula, poin + peringatan batch mendekati kedaluwarsa, bilah progres tier (`A2`), dan pengajuan Reseller.
- [x] CMS & Audit:
  - Modul **Pelanggan** (`/cms/customers`, `/cms/customers/[id]`, `/cms/customers/adjustments`, `/cms/customers/resellers`, ekspor CSV `/api/cms/export/customers`).
  - **Pengaturan toko** (`/cms/settings/store`), edit `Category.pointRateBp`, dan aksi refund saldo/manual di `/cms/orders/[id]`.
  - Pemetaan audit (`audit-log.ts`, `record-history.tsx`) dan kamus bilingual (`codes.ts`, `fields.ts`, `id/en`, `account-live`, `checkout`, `order`, `cms`).

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261219160000_wallet_points_reseller/migration.sql`, `prisma/seed-dev.ts`
- `apps/worker/src/index.ts`, `apps/web/src/app/api/internal/jobs/route.ts`
- `apps/web/src/lib/checkout/totals.ts`, `apps/web/src/server/{auth,settings,audit-log}.ts`
- `apps/web/src/server/wallet/{ledger,topup,refund}.ts`, `apps/web/src/server/points/ledger.ts`, `apps/web/src/server/reseller/service.ts`
- `apps/web/src/server/orders/{create,webhook,jobs,queries}.ts`, `apps/web/src/server/fulfillment/engine.ts`, `apps/web/src/server/cms/{orders,customers,fulfillment-actions}.ts`
- `apps/web/src/server/account/{orders,game-ids}.ts`, `apps/web/src/server/catalog/schemas.ts`
- `apps/web/src/app/api/orders/route.ts`, `apps/web/src/app/api/cms/export/[resource]/route.ts`, `apps/web/src/app/api/account/{balance/topup/route,balance/topup/simulate/route,balance/export/route,reseller/route}.ts`
- `apps/web/src/components/store/{hero-banner,order/order-view,checkout/checkout,checkout/payment-groups,checkout/order-summary,checkout/confirm-dialog}.tsx`
- `apps/web/src/components/account/{account-nav,parts,saved-ids,balance-panel,reseller-panel}.tsx`, `apps/web/src/components/ui/toast.tsx`, `apps/web/src/components/layout/modules.ts`, `apps/web/src/components/cms/record-history.tsx`
- `apps/web/src/app/[locale]/(store)/topup/[slug]/page.tsx`, `apps/web/src/app/[locale]/(store)/account/{layout,page,orders/page,balance/page,points/page,reseller/page}.tsx`
- `apps/web/src/app/[locale]/cms/(app)/catalog/categories/category-form.tsx`, `apps/web/src/app/[locale]/cms/(app)/orders/[id]/{page,actions,order-detail}.tsx`, `apps/web/src/app/[locale]/cms/(app)/customers/**`, `apps/web/src/app/[locale]/cms/(app)/settings/store/**`
- `apps/web/src/i18n/{codes,fields}.ts`, `apps/web/src/i18n/messages/{id,en,account-live-id,account-live-en,checkout-id,checkout-en,order-id,order-en,cms-id,cms-en}.ts`
- `tests/e2e/global-teardown.ts`, `tests/unit/wallet-points.test.ts`, `tests/integration/wallet-points.test.ts`, `tests/e2e/wallet-points.spec.ts`

## Verification

| Check | Hasil | Scope & catatan |
|---|---|---|
| `npm run format:check` | ✅ Lolos | Setelah normalisasi akhir Prettier |
| `npm run lint` | ✅ Lolos | Zero warning/error |
| `npm run typecheck` | ✅ Lolos | `@rd/web` & `@rd/worker` |
| `npm test` | ✅ 127/127 | 11 file Vitest (termasuk `wallet-points.test.ts`, `design-guard`, `i18n`) |
| `npm run test:integration` | ✅ 49/49 | 5 suite (`wallet-points.test.ts`: 7 skenario konkurensi, trigger DB, refund, FIFO, tier, RBAC) |
| `npm run build` | ✅ Lolos | Next 16 production build |
| `npm run test:e2e` (`PW_WORKERS=1`) | ✅ 191/192 (+1 skip by design) | Desktop `1440×900` + Mobile `390×844` + Axe WCAG 2.1 AA; screenshot QA `design/screenshots/07-*.png` |
| HTTP `/api/health` & `/id` | ✅ 200 OK | Dev server berjalan di `http://localhost:3000` |
