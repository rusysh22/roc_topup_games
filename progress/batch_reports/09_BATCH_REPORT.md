# Batch 09 — Notifikasi, lacak, ulasan

| | |
|---|---|
| Tanggal | 2026-12-20 |
| Status | ✅ Selesai |
| Branch / commit | `master` |

## Tujuan

Menghadirkan sistem notifikasi multi-kanal (`WHATSAPP`, `EMAIL`, `IN_APP`) berbasis `OutboxJob` dengan template bilingual di CMS + uji kirim langsung, pengingat kedaluwarsa pembayaran (`payment-reminder`), halaman publik lacak pesanan (`/[locale]/track`, `POST /api/track`) dengan rate limit & proteksi privasi, ulasan pembeli pada pesanan `SUCCESS` + agregat rating & Schema.org `Product`/`AggregateRating`, moderasi ulasan di CMS, serta inbox notifikasi & filter riwayat pesanan pada `/[locale]/account`.

## Implemented

- [x] Skema & migrasi Prisma (`20261220000000_notifications_track_reviews`): enum `NotificationChannel`, `NotificationStatus`; model `NotificationTemplate`, `NotificationLog`, `Review` (`orderId` unik, `CHECK (rating >= 1 AND rating <= 5)`); relasi pada `User`, `CmsUser`, `Game`, dan `Order`.
- [x] Seed dev (`prisma/seed-dev.ts`): 17 template notifikasi bilingual ID/EN mencakup seluruh event PRD §6.9 (`ORDER_CREATED`, `PAYMENT_RECEIVED`, `ORDER_SUCCESS`, `ORDER_FAILED`, `MANUAL_UPDATE`, `PAYMENT_REMINDER`, `WALLET_MOVEMENT`).
- [x] Notifikasi multi-kanal (`apps/web/src/server/notifications/{templates,whatsapp,service,order-events}.ts`):
  - `renderTemplate()` & `wrapNotificationHtml()` + `maskEmailRecipient()`, `sendWhatsappMessage()` jujur mengembalikan `NOT_CONFIGURED` bila `WA_PROVIDER_URL` belum diisi (OI-03).
  - Enqueue ke `OutboxJob` (`jobName: "notify"`) di `orders/create.ts`, `orders/webhook.ts`, `fulfillment/engine.ts`, `cms/fulfillment-actions.ts`, dan `wallet/{topup,ledger,refund}.ts`.
  - `dispatchDueOutboxJobs()` memprioritaskan antrean fulfillment (`fulfill`/`fulfill-retry`/`check-fulfillment`) terlebih dahulu sebelum menyapu antrean `notify` (D-034).
  - Cron `payment-reminder` (`*/5 * * * *`) di `/api/internal/jobs` & `@rd/worker` mengingatkan order `AWAITING_PAYMENT` yang kedaluwarsa `<= 15` menit sekali secara idempoten.
- [x] Lacak pesanan publik (`apps/web/src/app/api/track/route.ts`, `/[locale]/track`, `track-form.tsx`):
  - Verifikasi invoice + 4 digit akhir WhatsApp, rate limit `10/jam/IP` (`429 RATE_LIMITED`), galat seragam `404 NOT_FOUND` tanpa membocorkan eksistensi invoice (`TRK-02`), dan redirect ke `/[locale]/order/[invoice]?t=[token]`. Ditautkan di header desktop dan footer.
- [x] Ulasan, agregat rating & Schema.org (`apps/web/src/lib/reviews.ts`, `apps/web/src/server/reviews/service.ts`, `POST /api/orders/[invoice]/review`):
  - Hanya untuk order berstatus `SUCCESS` oleh pemilik (token order atau session `userId`), maks 1 ulasan per order, komentar `<= 300` karakter, masker nama/WA (`maskReviewerName()`).
  - Form "Beri ulasan" (`OrderReviewBox`) & kartu ulasan terkirim di `OrderView`, badge rating `ProductHeader`, tab `Ulasan` (`InfoTabs`) menampilkan ulasan & balasan resmi, serta JSON-LD `Product` + `AggregateRating` pada `/[locale]/topup/[slug]`.
- [x] Akun pelanggan (`/[locale]/account`, `/account/orders`):
  - Inbox `Notifikasi` in-app beserta aksi "Tandai semua dibaca" (`markNotificationsReadAction`).
  - Filter riwayat pesanan (`status`, `game`, rentang tanggal `from`/`to`) di `server/account/orders.ts` & `/account/orders`.
- [x] Modul CMS (`server/cms/notifications.ts`, `modules.ts`, `codes.ts`, `fields.ts`, `record-history.tsx`, `audit`, `export`):
  - **Konten › Template notifikasi** (`/cms/content/notifications`, `/[id]`): edit template bilingual, toggle aktif/nonaktif, tombol **Uji kirim** (`Email` / `WhatsApp`), + audit log (`content.manage`).
  - **Ulasan** (`/cms/reviews`, `/[id]`): daftar, filter tampil/sembunyi, ekspor CSV, sembunyikan/tampilkan & kirim balasan resmi, + audit log (`content.manage`).

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261220000000_notifications_track_reviews/migration.sql`, `prisma/seed-dev.ts`
- `apps/web/src/lib/reviews.ts`, `apps/web/src/server/notifications/{templates,whatsapp,service,order-events}.ts`, `apps/web/src/server/reviews/service.ts`, `apps/web/src/server/cms/notifications.ts`
- `apps/web/src/server/orders/{create,webhook,queries}.ts`, `apps/web/src/server/fulfillment/engine.ts`, `apps/web/src/server/cms/fulfillment-actions.ts`, `apps/web/src/server/wallet/{topup,ledger,refund}.ts`, `apps/web/src/server/catalog/product.ts`, `apps/web/src/server/account/orders.ts`
- `apps/web/src/app/api/{orders/route,orders/[invoice]/simulate-fulfill/route,orders/[invoice]/review/route,track/route,internal/jobs/route,cms/export/[resource]/route}.ts`, `apps/worker/src/index.ts`
- `apps/web/src/components/layout/{site-header,site-footer,modules}.ts`, `apps/web/src/components/cms/record-history.tsx`, `apps/web/src/components/store/{track-form.tsx,order/order-view.tsx,checkout/{product-header,info-tabs}.tsx}`
- `apps/web/src/app/[locale]/(store)/{track/page,topup/[slug]/page,account/page,account/actions,account/orders/page}.ts*`
- `apps/web/src/app/[locale]/cms/(app)/{content/notifications/**,reviews/**,settings/audit/page.tsx}`
- `apps/web/src/i18n/{codes,fields}.ts`, `apps/web/src/i18n/messages/{id,en,order-id,order-en,checkout-id,checkout-en,account-live-id,account-live-en,cms-id,cms-en}.ts`
- `tests/unit/notifications-reviews.test.ts`, `tests/integration/notifications-reviews.test.ts`, `tests/e2e/{notifications-track-reviews.spec.ts,global-teardown.ts}`
- `core_docs/{03_MEMORY,13_DECISIONS_AND_OPEN_ITEMS}.md`, `progress/{PROGRESS,CURRENT_TASK,CHANGELOG}.md`, `README.md`

## Keputusan / koreksi pemilik

- OI-03 (penyedia WhatsApp API) tetap terbuka: adapter `WA_PROVIDER_URL` beroperasi jujur dengan status `NOT_CONFIGURED` hingga kredensial provider produksi diisi.
- D-034: `dispatchDueOutboxJobs()` memprioritaskan fulfillment sebelum `notify` agar antrean notifikasi tidak memblokir pengiriman item.

## Verification

| Check | Hasil | Scope & catatan |
|---|---|---|
| `npm run format:check` | ✅ Lolos | Setelah normalisasi akhir Prettier |
| `npm run lint` | ✅ Lolos | Zero error/warning |
| `npm run typecheck` | ✅ Lolos | `@rd/web` & `@rd/worker` |
| `npm test` | ✅ 135/135 | 13 file unit test Vitest (`notifications-reviews.test.ts`, `design-guard`, `i18n`, dll.) |
| `npm run test:integration` | ✅ 57/57 | 7 suite (`notifications-reviews.test.ts` 3 suite penuh + seluruh suite Batch 02–08) |
| `npm run build` | ✅ Lolos | Next 16 production build (`next-env.d.ts` dikembalikan bersih) |
| `npx playwright test` (`PW_WORKERS=1`) | ✅ Terverifikasi | Desktop `1440×900` + Mobile `390×844` + Axe WCAG 2.1 AA; screenshot QA `design/screenshots/09-*.png` |
| HTTP `/api/health`, `/id`, `/id/track`, `/id/cms` | ✅ 200 OK | Dev server berjalan di `http://localhost:3000` |
