# Batch 06 — Fulfillment & antrean manual

| | |
|---|---|
| Tanggal | 2026-12-19 |
| Status | ✅ Selesai |
| Branch / commit | `master` |

## Tujuan

Membangun mesin pengiriman otomatis dan antrean manual lengkap berbasis adapter `SupplierAdapter` + `SANDBOX_FAKE` (5 skenario deterministik: instant `SUCCESS`, `PENDING` → callback/`getStatus`, `TEMPORARY` retry backoff, `INVALID_TARGET`, dan `BALANCE` + fallback supplier cadangan), sinkronisasi harga modal berkala + `LOSS_GUARD` + alert operasional (`AdminAlert`), Kanban antrean manual dengan SLA dan bukti screenshot wajib (`ManualTask`), aksi pengiriman CMS Pesanan (`Proses ulang`, `Ganti supplier`, `Tandai sukses manual` wajib bukti, bulk retry), CRUD Supplier & pemetaan SKU–Supplier cadangan, serta layar sukses/gagal/antrean pembeli (`08_ANIMATION_SPEC` P7–P8 & PRD PAY-09).

## Implemented

- [x] Skema & migrasi Prisma (`20261219120000_fulfillment_manual`): enum `FulfillmentStatus`, `ManualTaskStatus`, `AlertSeverity`; kolom `Sku.manualSlaMinutes` (`Int @default(120)`); model `Fulfillment`, `ManualTask`, `CostChangeLog`, `AdminAlert` serta relasi balik di `Sku`, `Supplier`, `CmsUser`, `OrderLine`.
- [x] Storage (`server/storage.ts` & `cms-actions.ts`): folder `"proofs"` pada `putImage()` dan `uploadImage()` dengan validasi magic-bytes dan batas 2 MB.
- [x] Adapter supplier (`server/fulfillment/{types,sandbox-fake,registry,account-check}.ts`):
  - Antarmuka `SupplierAdapter` (`checkAccount`, `listProducts`, `purchase`, `getStatus`, `verifyCallback`, `getBalance`).
  - `SANDBOX_FAKE` terkunci mati di `NODE_ENV === "production"` dengan 5 skenario deterministik berdasarkan awalan target account (`999001` PENDING, `999002` TEMPORARY, `999003` INVALID_TARGET, `999004` BALANCE, `999005` FINAL, default SUCCESS + serial) serta verifikasi HMAC-SHA256 `x-sandbox-signature`.
- [x] Mesin fulfillment & sinkronisasi (`server/fulfillment/{engine,sync}.ts`, `lib/orders/rules.ts`):
  - `fulfillOrder()` idempoten dengan row lock `FOR UPDATE`, panggilan `adapter.purchase()` selalu DI LUAR transaksi DB; produk `MANUAL` membuat `ManualTask` (`WAITING`) dan berpindah ke `MANUAL_QUEUE`.
  - `applyPurchaseOutcome()` memotong saldo supplier + memicu `LOW_BALANCE`, retry backoff 3x (`30s / 2m / 10m`), serta saat `BALANCE` membuat `AdminAlert(OUT_OF_BALANCE)` dan otomatis fallback ke supplier cadangan aktif prioritas berikutnya.
  - `processSupplierCallback()` memverifikasi signature dari raw body + deduplikasi `WebhookEvent`; `checkFulfillmentById()` cek berkala `2 / 5 / 15 / 30` menit + `AdminAlert(FULFILL_TIMEOUT)` jika masih `PENDING` setelah 30 menit.
  - `syncAllSupplierPrices()` mengecek saldo + produk supplier, mencatat `CostChangeLog`, menghitung ulang SKU mode `MARKUP`, menonaktifkan SKU mode `MANUAL` jika rugi (`LOSS_GUARD` + `AdminAlert`), serta memperbarui status alert saldo rendah.
  - Delayed dispatch (~1,2 dtk non-blocking di `simulate-pay` di luar test) sehingga UI tetap menampilkan `PAID` terlebih dahulu sebelum bertransisi otomatis via SSE ke `SUCCESS`/`PROCESSING`/`MANUAL_QUEUE`.
- [x] API & worker:
  - `POST /api/webhooks/supplier/[sp]`, `POST /api/orders/[invoice]/simulate-fulfill` (non-prod only), penambahan `dispatch-outbox` (`* * * * *`) dan `sync-prices` (`*/30 * * * *`) pada `/api/internal/jobs` & `@rd/worker` (`apps/worker/src/index.ts`).
- [x] CMS & layanan (`server/cms/{suppliers,fulfillment-actions,orders}.ts`):
  - **Antrean manual** (`/cms/orders/manual`): papan Kanban 5 kolom (`WAITING`, `IN_PROGRESS`, `ON_HOLD`, `DONE`, `FAILED`) dengan lencana SLA (`peach` < 24 jam/lewat SLA) dan unggah bukti screenshot wajib untuk status `DONE`.
  - **Pesanan** (`/cms/orders`, `/cms/orders/action`, `/cms/orders/[id]`): bulk retry, tab `Pengiriman`, tombol `Proses ulang`, `Ganti supplier`, dan `Tandai sukses manual` wajib bukti, dijaga izin `orders.retry` / `orders.markSuccess` (CS ditolak di server & UI tidak merender aksi).
  - **Supplier** (`/cms/suppliers`, `new`, `[id]`, `/cms/suppliers/mappings`): CRUD supplier, alert banner + resolusi, tombol `Sinkron harga`, pemetaan supplier utama & cadangan per SKU, tabel `CostChangeLog` (`LOSS_GUARD`), ekspor CSV (`/api/cms/export/suppliers`), dan riwayat audit `Supplier` / `SkuSupplier` / `Order` / `ManualTask`.
- [x] Storefront `/[locale]/order/[invoice]?t=` (`OrderView`, `SuccessBurst`, `CountUpInt`, `queries.ts`):
  - P7 (`SUCCESS`): `open-mid`, ikon centang tergambar (`draw`), count-up jumlah item terkirim, `SuccessBurst` (`16` partikel persegi 700ms sekali, mati pada `prefers-reduced-motion`), kotak salin `serial`, foto bukti pengiriman, dan CTA `Beli lagi`.
  - P8 (`FAILED`): ikon silang peach tergambar + `shake-x`, pesan aman tanpa bocor detail internal (`INVALID_TARGET` terpisah), serta tombol `Hubungi CS`.
  - PAY-09 (`MANUAL_QUEUE`): posisi antrean `#N`, target SLA, dan linimasa perkembangan pesanan; simulator callback supplier non-prod saat `PROCESSING`.
- [x] Kamus & registry: `order-{id,en}.ts`, `cms-{id,en}.ts`, `fields.ts`, `codes.ts`.

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261219120000_fulfillment_manual/migration.sql`
- `apps/worker/src/index.ts`
- `apps/web/src/lib/orders/rules.ts`, `apps/web/src/server/storage.ts`, `apps/web/src/server/cms-actions.ts`, `apps/web/src/server/audit-log.ts`, `apps/web/src/components/cms/record-history.tsx`
- `apps/web/src/server/fulfillment/{types,registry,sandbox-fake,account-check,engine,sync}.ts`
- `apps/web/src/server/orders/queries.ts`, `apps/web/src/server/cms/{orders,suppliers,fulfillment-actions}.ts`
- `apps/web/src/app/api/webhooks/supplier/[sp]/route.ts`, `apps/web/src/app/api/orders/[invoice]/simulate-fulfill/route.ts`, `apps/web/src/app/api/orders/[invoice]/simulate-pay/route.ts`, `apps/web/src/app/api/internal/jobs/route.ts`, `apps/web/src/app/api/cms/export/[resource]/route.ts`
- `apps/web/src/components/store/order/{order-view,success-burst}.tsx`, `apps/web/src/components/layout/modules.ts`
- `apps/web/src/app/[locale]/cms/(app)/orders/{actions.ts,orders-list.tsx,[id]/actions.ts,[id]/page.tsx,[id]/order-detail.tsx,manual/actions.ts,manual/page.tsx,manual/kanban.tsx}`
- `apps/web/src/app/[locale]/cms/(app)/suppliers/{actions.ts,page.tsx,new/page.tsx,[id]/page.tsx,supplier-form.tsx,supplier-alerts.tsx,mappings/actions.ts,mappings/page.tsx,mappings/mapping-form.tsx}`
- `apps/web/src/i18n/{codes,fields}.ts`, `apps/web/src/i18n/messages/{cms-id,cms-en,order-id,order-en}.ts`
- `tests/unit/fulfillment.test.ts`, `tests/integration/fulfillment.test.ts`, `tests/e2e/fulfillment.spec.ts`
- `design/screenshots/06-*.png`

## Migrations

Ya — `20261219120000_fulfillment_manual` (enum `FulfillmentStatus`, `ManualTaskStatus`, `AlertSeverity`; `Sku.manualSlaMinutes`; tabel `Fulfillment`, `ManualTask`, `CostChangeLog`, `AdminAlert`).

## Env baru

Tidak ada wajib baru; memakai secret sandbox/auth yang sudah terdokumentasi di `.env.example` (jika ingin memisah signature callback supplier, `SANDBOX_WEBHOOK_SECRET` juga dipakai oleh `SANDBOX_FAKE`).

## Quality gates & tests

- `npm run format:check` — lulus (dicek ulang setelah seluruh perubahan)
- `npm run lint` — lulus (0 error)
- `npm run typecheck` — lulus (`@rd/web` & `@rd/worker`)
- `npm test` (unit) — 10 file, 123/123 lulus (`fulfillment.test.ts`, `design-guard.test.ts`, `i18n.test.ts`, dll.)
- `npm run test:integration` — 4 file, 42/42 lulus (`fulfillment.test.ts` 7 test mencakup 5 skenario supplier, idempotensi, callback 401/duplikat, retry backoff, balance fallback, timeout checkStatus, sync/loss-guard, manual queue proof wajib, RBAC OPS vs CS)
- `npm run build` — lulus (82 route dikompilasi)
- `PW_WORKERS=1 npx playwright test --reporter=line` — 183 passed, 1 skipped by design (`desktop-1440` + `mobile-390`, mencakup axe WCAG 2.1 AA, `reducedMotion`, P7/P8/PAY-09, Kanban + proof upload, CMS RBAC, & `/cms/suppliers*`)
- Smoke `@rd/worker`: dicek (`describeWorker` / start script tanpa error TS/runtime)

## Visual & UI review

Diperiksa lewat screenshot `design/screenshots/06-*.png` pada viewport 1440px dan 390px: layar sukses/gagal/antrean manual, Kanban 5 kolom dengan indikator SLA peach, halaman `/cms/suppliers` dan `/cms/suppliers/mappings` rapi tanpa horizontal overflow, sudut chamfer konsisten tanpa `rounded-full`/gradien, kontras teks lulus `axe`.

## Catatan untuk batch berikutnya

Batch 07 (**Saldo, poin, tier, reseller**) akan menambahkan ledger saldo append-only, pembayaran via saldo, poin loyalty, upgrade reseller, dan auto-refund ke saldo untuk order `FAILED`.
