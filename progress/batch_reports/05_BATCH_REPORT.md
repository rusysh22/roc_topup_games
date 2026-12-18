# Batch 05 — Order engine + payment (sandbox)

| | |
|---|---|
| Tanggal | 2026-12-19 |
| Status | ✅ Selesai |
| Branch / commit | `master` |

## Tujuan

Membangun mesin order dan integrasi pembayaran berbasis adapter (`PaymentGateway` + `SANDBOX_FAKE`), halaman `/[locale]/order/[invoice]?t=` dengan SSE + polling real-time (PRD §6.4, `08_ANIMATION_SPEC.md` P1–P6), job kedaluwarsa & rekonsiliasi via `@rd/worker` (`pg-boss`), serta modul CMS **Pesanan** (lihat semua + Perlu tindakan + detail, tanpa aksi fulfillment/refund) dan CRUD **Metode pembayaran**.

## Implemented

- [x] Skema & migrasi Prisma (`20261218170000_orders_payment`): enum `OrderStatus`, `PaymentStatus`, `OutboxStatus`; model `Order`, `OrderLine`, `Payment`, `OrderEvent` (trigger Postgres `order_event_no_update_delete` & `order_event_no_truncate` → `rd_reject_mutation()`), `WebhookEvent`, `OutboxJob`, serta relasi balik di `User`, `Game`, `Sku`, `PaymentMethod`.
- [x] Adapter payment gateway (`server/payments/{types,sandbox-fake,registry}.ts`): antarmuka `PaymentGateway` (`createCharge`, `getStatus`, `verifyWebhook`) dan `SANDBOX_FAKE` (hanya aktif ketika `NODE_ENV !== "production"`, menghasilkan QRIS, VA, e-wallet QR + deeplink, kode retail, serta verifikasi HMAC-SHA256 pada header `x-sandbox-signature`).
- [x] Mesin order (`server/orders/*`, `lib/orders/rules.ts`):
  - Token akses publik (`deriveOrderToken`, `hashOrderToken`, `verifyOrderToken`) diturunkan deterministik dari `idempotencyKey` + rahasia server (DB hanya menyimpan hash SHA-256).
  - State machine tunggal `transitionOrder()` dengan lock baris `SELECT … FOR UPDATE`, pengecekan `ALLOWED_TRANSITIONS`, penulisan `OrderEvent` append-only, dan `OutboxJob`.
  - `createOrder()`: idempoten penuh lewat `idempotencyKey` (tahan request paralel), Turnstile opsional (dilewati bersih jika `TURNSTILE_SECRET` belum diisi), validasi produk/akun/metode dari DB, hitung ulang total via `quoteMethod` (tolak `409 PRICE_CHANGED` jika `expectedTotal` berbeda), dan memanggil `gateway.createCharge()` di luar transaksi DB (bila gagal → order dibatalkan ke `CANCELLED`, membalas `502`).
  - `processPaymentWebhook()` & `applyVerifiedPaymentEvent()`: verifikasi signature dari raw body, deduplikasi `WebhookEvent`, nominal dibayar berbeda → `ON_HOLD`, nominal cocok → `PAID` + enqueue `OutboxJob` (`fulfill`).
  - Job `expireDueOrders()` (order `AWAITING_PAYMENT` melewati `expiresAt` → `EXPIRED`) dan `reconcilePendingPayments()` (order `AWAITING_PAYMENT` berusia > 2 menit dicek lewat `gateway.getStatus`).
- [x] API & worker:
  - `POST /api/orders` (menggantikan stub 501; rate limit 10/menit/IP, wajib `idempotency-key` 16–64 karakter), `GET /api/orders/[invoice]?t=`, `GET /api/orders/[invoice]/stream` (SSE poll 1,5 dtk hingga 55 dtk, tutup otomatis di status final), `POST /api/orders/[invoice]/simulate-pay` (hanya non-production, memicu webhook bertanda tangan), `POST /api/webhooks/payment/[gw]`, dan `POST /api/internal/jobs` (`x-worker-secret` timing-safe).
  - Worker `apps/worker/src/index.ts` menggunakan `pg-boss` menjadwalkan `expire-order` (`* * * * *`) dan `reconcile-payment` (`*/5 * * * *`) zona waktu `Asia/Jakarta`.
- [x] Storefront UI:
  - Dialog konfirmasi & checkout (`checkout.tsx`, `confirm-dialog.tsx`) mengirim `expectedTotal`, menampilkan banner harga berubah saat `409 PRICE_CHANGED`, dan mengarahkan ke `/[locale]/order/[invoice]?t=` saat 200/201.
  - Halaman `/[locale]/order/[invoice]` (`OrderView`): QR SVG (`qrcode`) + tombol Unduh QR + sudut QR berkedip (P1/P2), nomor VA monospace + salin + akordeon m-Banking & ATM (P3), deeplink e-wallet, kode retail, countdown (P4), stepper 4 tahap (P5), panel "Diproses" berganti catatan (P6), SSE + fallback polling 5 detik, dan panel simulator `SANDBOX_FAKE` non-production.
- [x] CMS & i18n:
  - **Metode pembayaran** (`/cms/payments/methods`, `new`, `[id]`, bulk aktif/nonaktif, ekspor CSV `/api/cms/export/paymentMethods`, izin `suppliers.manage`, riwayat audit `RecordHistory` + `recordHistory`).
  - **Pesanan** (`/cms/orders`, `/cms/orders/action`, `/cms/orders/[id]` dengan status bar gaya Odoo + tab Ringkasan/Pembayaran/Linimasa, ekspor CSV `/api/cms/export/orders`, izin `orders.view`, masking nomor WA via `maskPhone` bagi peran tanpa `orders.viewFullPhone`). Tanpa tombol aksi pengiriman/refund (hadir Batch 06/07).
  - Kamus bilingual `order-{id,en}.ts`, pembaruan `id.ts`, `en.ts`, `checkout-{id,en}.ts`, `cms-{id,en}.ts`, `codes.ts`, `fields.ts`.

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261218170000_orders_payment/migration.sql` — skema order/pembayaran & trigger append-only `OrderEvent`.
- `apps/worker/package.json`, `apps/worker/src/index.ts`, `.env.example`, `README.md` — `pg-boss` worker & variabel env `SANDBOX_WEBHOOK_SECRET`, `WORKER_SECRET`.
- `apps/web/src/lib/orders/rules.ts` — tabel transisi `ALLOWED_TRANSITIONS` & `maskPhone`.
- `apps/web/src/server/payments/{types,sandbox-fake,registry}.ts` — kontrak gateway & adapter `SANDBOX_FAKE`.
- `apps/web/src/server/fraud/turnstile.ts` — verifikasi Turnstile (`verifyTurnstile`).
- `apps/web/src/server/orders/{tokens,state-machine,create,webhook,jobs,queries}.ts` — seluruh logika domain order.
- `apps/web/src/server/cms/{orders,payment-methods}.ts`, `apps/web/src/server/audit-log.ts`, `apps/web/src/components/cms/record-history.tsx` — layanan CMS Pesanan & Metode bayar + perbaikan izin & diff riwayat `PaymentMethod`.
- `apps/web/src/app/api/orders/route.ts`, `apps/web/src/app/api/orders/[invoice]/{route,stream/route,simulate-pay/route}.ts`, `apps/web/src/app/api/webhooks/payment/[gw]/route.ts`, `apps/web/src/app/api/internal/jobs/route.ts`, `apps/web/src/app/api/cms/export/[resource]/route.ts` — seluruh route handler API Batch 05.
- `apps/web/src/components/store/checkout/{checkout,confirm-dialog}.tsx`, `apps/web/src/components/store/order/order-view.tsx`, `apps/web/src/app/[locale]/(store)/order/[invoice]/page.tsx` — UI checkout → halaman bayar.
- `apps/web/src/app/[locale]/cms/(app)/orders/{orders-list.tsx,page.tsx,action/page.tsx,[id]/page.tsx,[id]/order-detail.tsx}`, `apps/web/src/app/[locale]/cms/(app)/payments/methods/{actions.ts,method-form.tsx,page.tsx,new/page.tsx,[id]/page.tsx}`, `apps/web/src/components/layout/modules.ts` — modul CMS Pesanan & Metode pembayaran.
- `apps/web/src/i18n/{codes,fields}.ts`, `apps/web/src/i18n/messages/{id,en,checkout-id,checkout-en,cms-id,cms-en,order-id,order-en}.ts`.
- `tests/unit/{orders,i18n}.test.ts`, `tests/integration/orders.test.ts`, `tests/e2e/{orders.spec,topup.spec,checkout-account.spec}.ts`.
- `design/screenshots/05-*.png` — 11 screenshot QA desktop & mobile.

## Migrations

Ya — `20261218170000_orders_payment` (tabel `Order`, `OrderLine`, `Payment`, `OrderEvent`, `WebhookEvent`, `OutboxJob`, enum `OrderStatus`, `PaymentStatus`, `OutboxStatus`, serta trigger `order_event_no_update_delete` dan `order_event_no_truncate`).

## Env baru

- `SANDBOX_WEBHOOK_SECRET` (opsional di dev; fallback ke turunan HMAC dari secret auth)
- `WORKER_SECRET` (opsional di dev; fallback ke `worker:<authSecret>`)
- `TURNSTILE_SECRET` (sudah terdaftar sebelumnya; jika kosong di dev/E2E verifikasi dilewati bersih)

## Security

- Total transaksi selalu dihitung ulang di server via `quoteMethod` memakai `BigInt`; manipulasi harga/nominal di klien ditolak `409 PRICE_CHANGED` atau `400 AMOUNT_OUT_OF_RANGE`.
- Token publik halaman `/order/[invoice]?t=` disimpan sebagai hash SHA-256 dan dicek memakai `timingSafeEqual`; token yang diturunkan deterministik dari `idempotencyKey` aman untuk permintaan paralel.
- Adapter `SANDBOX_FAKE` dan endpoint `/api/orders/[invoice]/simulate-pay` terkunci mati saat `NODE_ENV === "production"`.
- Webhook diverifikasi dengan HMAC-SHA256 atas raw body (`401 INVALID_SIGNATURE` jika tidak sah) dan dideduplikasi via `(source, eventId)`.
- Nomor WhatsApp pembeli disamarkan di CMS (`maskPhone`) untuk peran tanpa izin `orders.viewFullPhone`.

## Verification

```
npm run format:check     → All matched files use Prettier code style!
npm run lint             → bersih (0 error)
npm run typecheck        → bersih (@rd/web + @rd/worker)
npm test                 → 118/118 lulus (9 file)
npm run test:integration → 35/35 lulus (3 file)
npm run build            → sukses (rute /[locale]/order/[invoice], /cms/orders*, /cms/payments/methods*, /api/orders*, /api/webhooks/payment/[gw], /api/internal/jobs)
npx playwright test      → 169 lulus, 1 dilewati by design, 0 gagal (PW_WORKERS=1, desktop-1440 + mobile-390)
```

Catatan cakupan / tes yang dilewati dan alasannya:

- 1 dilewati by design = tes C13 (`topup.spec.ts`) di viewport `mobile-390` (tombol Beli di mobile baru muncul setelah nominal dipilih).
- Saat run paralel 4 worker pertama kali di Windows dev server (`PW_WORKERS=4`), `tests/e2e/helpers/auth.ts` sesekali menemui race baca file JSON outbox email `.data/mail` ketika 4 worker menulis bersamaan (`SyntaxError: Unexpected end of JSON input`); diulang berurutan (`PW_WORKERS=1`) seluruh 169/169 tes (+1 skip by design) lulus bersih tanpa error.

Smoke check worker: `node apps/worker/src/index.ts` → `rd-worker: pg-boss active (expire-order, reconcile-payment)`.

## Visual QA (batch UI)

- 1440px: `05-order-qris-1440.png`, `05-order-paid-1440.png`, `05-order-va-1440.png`, `05-order-hold-1440.png`, `05-cms-orders-1440.png`, `05-cms-order-detail-1440.png`, `05-cms-payment-methods-1440.png`. Layout 7fr/5fr di `/order`, sudut QR volt berkedip, angka tabular countdown, panel sandbox terpisah dengan garis putus-putus, detail pesanan & CMS tanpa overflow.
- 390px: `05-order-qris-390.png`, `05-order-va-390.png`, `05-cms-orders-390.png`, `05-cms-payment-methods-390.png`. Tanpa overflow horizontal, tombol salin & CTA pas di layar sempit.
- Perbaikan a11y dari E2E: teks "Halaman ini diperbarui otomatis." di panel QRIS diubah dari `text-ash` (rasio kontras 3.11) ke `text-fog` agar lolos WCAG 2 AA `4.5:1`.

## Keputusan / koreksi pemilik di batch ini (kutip apa adanya)

- 2026-12-18/19: "tolong lanjutkan pekerjaan ini, sudah sampai mana dan tolong buat commit dan pushnya atas nama user github rusysh22 yang sudah konek, dan jalankan juga nantinya di localhost:3000"

## Keputusan dibuat

- **D-028** — Token publik order (`/order/[invoice]?t=`) diturunkan deterministik via HMAC-SHA256 dari `idempotencyKey` (`deriveOrderToken`), dan hanya hash SHA-256-nya disimpan DB, agar N request paralel mengembalikan URL & token yang identik.
- **D-029** — Turnstile dilewati bersih ketika `TURNSTILE_SECRET` belum dikonfigurasi, dan rahasia webhook sandbox (`SANDBOX_WEBHOOK_SECRET`) serta worker (`WORKER_SECRET`) memiliki fallback HMAC/prefix berbasis `resolveAuthSecret()` di mode non-production. Dependensi baru: `pg-boss@12.43.0` di `@rd/worker`.

## Open items

- OI-01 — adapter payment gateway nyata (Xendit/Midtrans/Tripay) menggantikan `SANDBOX_FAKE` ketika kredensial produksi siap.
- OI-09 — Turnstile site/secret key nyata dan `WORKER_SECRET` khusus saat deploy produksi (Batch 11).

## Next batch

Batch 06 — Fulfillment otomatis + worker (sandbox).
