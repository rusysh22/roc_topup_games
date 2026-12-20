# Batch 10 — Dashboard, laporan, rekonsiliasi

| | |
|---|---|
| Tanggal | 2026-12-20 |
| Status | ✅ Selesai |
| Branch / commit | `master` |

## Tujuan

Menyediakan pusat pemantauan operasional dan keuangan di CMS (Dashboard 30 hari, 5 jenis laporan dengan ekspor CSV aman formula, Wizard Rekonsiliasi harian 3 kolom, Audit Log Viewer + detail snapshot JSON), sistem antifraud (CMS Daftar Hitam / `BlacklistEntry` serta penahanan otomatis order besar akun baru ke `ON_HOLD` + `AdminAlert` `FRAUD_REVIEW` dan aksi **Lepas tahanan**), serta mengganti statistik kepercayaan beranda (`HOME-07`) agar dihitung langsung dari transaksi dan ulasan nyata di database.

## Implemented

- [x] Skema & migrasi Prisma (`20261220120000_dashboard_reports_recon_fraud`): enum `BlacklistKind` (`PHONE`, `EMAIL`, `GAME_ID`, `IP`); model `BlacklistEntry`, `ReconciliationRun`; relasi pada `CmsUser`.
- [x] Seed dev (`prisma/seed-dev.ts`): mengganti setting statis `home.trust` dengan perhitungan live dari DB (`HOME-07`), menambahkan `fraud.newAccountThreshold` (`"1000000"`) dan `home.trustMinTransactions` (`5`), serta menambahkan 6 order historis `SUCCESS` dan 2 ulasan nyata agar blok `Fakta Rusydani Diamond` beranda tampil berbasis data nyata tanpa mengganggu uji produk `arena-legends`.
- [x] Antifraud & Daftar Hitam (`server/fraud/check.ts`, `server/orders/{create,webhook}.ts`, `server/policy.ts`, `server/settings.ts`):
  - Izin `fraud.manage` untuk peran `OWNER` dan `OPS`.
  - Normalisasi nomor WA/email/IP/ID game (`normalizeBlacklistValue()`, `findBlacklistHit()`) menolak checkout yang masuk daftar hitam aktif dengan HTTP `403 BLOCKED` (UI dialog checkout `submit="blocked"`).
  - Deteksi order besar akun baru (`isNewAccountLargeOrder()`, `total >= fraudNewAccountThreshold` dengan `0` transaksi `SUCCESS` sebelumnya) di pembayaran `BALANCE` maupun webhook gateway `PAID` → status `ON_HOLD`, `AdminAlert` `FRAUD_REVIEW`, dan aksi CMS **Lepas tahanan** (`releaseCmsOrderHold()` / `releaseOrderHoldAction`) di `/cms/orders/[id]`.
  - Konfigurasi `fraudNewAccountThreshold` & `homeTrustMinTransactions` di **Pengaturan › Pengaturan toko**.
- [x] CMS Daftar Hitam (`/cms/customers/blacklist`, `/new`, `/[id]`): CRUD daftar blokir (`ListPage` + `FormPage`), filter jenis & status, ekspor CSV `/api/cms/export/blacklist`, serta catatan riwayat & audit log.
- [x] Dashboard CMS (`/cms/dashboard`, `server/cms/dashboard.ts`):
  - 4 kartu KPI harian dibanding kemarin (`% delta` omzet & laba kotor, sukses/gagal + rata-rata kirim detik, antrean perhatian + alert aktif).
  - Grafik garis SVG ganda 30 hari vs 30 hari sebelumnya (`RevenueLineChart` dengan `stroke-volt` / `stroke-fog`), tabel Top 10 **Perlu tindakan**, serta kartu **Saldo supplier** berindikator ambang batas minimum & peringatan aktif.
- [x] 5 Laporan CMS + ekspor CSV (`/cms/reports`, `/profit`, `/methods`, `/suppliers`, `/manual`, `server/cms/reports.ts`, `components/cms/report-shell.tsx`):
  - Laporan Penjualan Harian, Laba per SKU (omzet/modal/margin), Per Metode Bayar, Per Supplier, serta Antrean Manual & Kepatuhan SLA beserta filter rentang tanggal WIB dan unduh CSV formula-safe (`/api/cms/export/report-*`).
- [x] Wizard Rekonsiliasi Harian 3 langkah (`/cms/payments/reconciliation`, `server/cms/reconciliation.ts`):
  - Langkah 1: pilih tanggal WIB & opsional unggah/tempel CSV settlement gateway.
  - Langkah 2: tabel perbandingan 3 kolom (`Gateway ↔ Pesanan toko ↔ Supplier`) yang menyembunyikan baris cocok secara default dan mengelompokkan 5 kategori (`MATCHED`, `PAID_WITHOUT_ORDER`, `ORDER_SUCCESS_NO_SUPPLIER`, `AMOUNT_MISMATCH`, `SUPPLIER_SUCCESS_ORDER_FAILED`).
  - Langkah 3: ringkasan angka, ekspor CSV `/api/cms/export/reconciliation`, catatan, dan tombol **Tandai sudah ditinjau** menyimpan `ReconciliationRun` + log audit `reconcile_review`.
- [x] Enhanced Audit Log Viewer (`/cms/settings/audit`, `/[id]`, `server/audit-log.ts`, `components/cms/record-history.tsx`):
  - Filter `entity`, `action`, rentang tanggal `from`/`to`, ekspor CSV `/api/cms/export/audit`, dan halaman detail `/cms/settings/audit/[id]` menampilkan metadata pelaku/IP serta JSON `Snapshot sebelum` & `Snapshot sesudah`.
- [x] HOME-07 Data Nyata (`server/catalog/storefront.ts`): `computeHomeTrust()` menghitung jumlah `Order SUCCESS`, rata-rata waktu kirim, agregat `Review`, dan jumlah `PaymentMethod` aktif dari DB; otomatis menyembunyikan blok `Fakta Rusydani Diamond` jika transaksi sukses di bawah `homeTrustMinTransactions`.

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261220120000_dashboard_reports_recon_fraud/migration.sql`, `prisma/seed-dev.ts`
- `apps/web/src/server/fraud/check.ts`, `apps/web/src/server/cms/{dashboard,reports,reconciliation,blacklist,fulfillment-actions}.ts`
- `apps/web/src/server/{policy,settings,audit-log}.ts`, `apps/web/src/server/catalog/storefront.ts`, `apps/web/src/server/orders/{create,webhook}.ts`
- `apps/web/src/components/cms/{report-shell,record-history}.tsx`, `apps/web/src/components/layout/modules.ts`, `apps/web/src/components/store/checkout/confirm-dialog.tsx`
- `apps/web/src/app/[locale]/cms/(app)/{dashboard/**,reports/**,payments/reconciliation/**,customers/blacklist/**,orders/[id]/**,settings/store/**,settings/audit/**}`
- `apps/web/src/app/api/cms/export/[resource]/route.ts`
- `apps/web/src/i18n/{codes,fields}.ts`, `apps/web/src/i18n/messages/{checkout-id,checkout-en,cms-id,cms-en}.ts`
- `tests/unit/batch10.test.ts`, `tests/integration/dashboard-reports-fraud.test.ts`, `tests/e2e/{dashboard-reports-recon-fraud.spec.ts,global-teardown.ts}`
- `core_docs/{03_MEMORY,13_DECISIONS_AND_OPEN_ITEMS}.md`, `progress/{PROGRESS,CURRENT_TASK,CHANGELOG}.md`, `README.md`

## Keputusan / koreksi pemilik

- D-035: Ambang penahanan order besar akun baru (`fraud.newAccountThreshold` default Rp 1.000.000) dan ambang tampil blok `Fakta` beranda (`home.trustMinTransactions` default 5) dikonfigurasi langsung melalui CMS Store Settings (`OI-10`). `HOME-07` tidak lagi memakai angka statis dan otomatis sembunyi bila di bawah ambang.

## Verification

| Check | Hasil | Scope & catatan |
|---|---|---|
| `npm run format:check` | ✅ Lolos | Setelah normalisasi akhir Prettier |
| `npm run lint` | ✅ Lolos | Zero error/warning |
| `npm run typecheck` | ✅ Lolos | `@rd/web` & `@rd/worker` |
| `npm test` | ✅ 138/138 | 14 file unit test Vitest (`batch10.test.ts`, `design-guard`, `i18n`, dll.) |
| `npm run test:integration` | ✅ 61/61 | 8 suite (`dashboard-reports-fraud.test.ts` 4 suite + seluruh suite Batch 02–09) |
| `npm run build` | ✅ Lolos | Next 16 production build 158 route (`next-env.d.ts` dikembalikan bersih) |
| `npx playwright test tests/e2e/dashboard-reports-recon-fraud.spec.ts` | ✅ 4/4 Lolos | Desktop `1440×900` & Mobile `390×844` + Axe WCAG 2.1 AA + nol overflow; screenshot `design/screenshots/10-*.png` |
| `npx playwright test` (`PW_WORKERS=1`) | ⚠️ 203/206 + re-run | 203 passed, 1 skipped by design; 2 kegagalan awal pada `mobile-390` (`orders.spec.ts:73` & `auth.spec.ts:75`) lolos bersih saat diuji ulang (`23/24` lalu `5/5`) |
| HTTP `/api/health`, `/id`, `/id/cms` | ✅ 200 OK | Dev server berjalan di `http://localhost:3000` |
