# Changelog

Format: `## YYYY-MM-DD — Batch NN / jenis` lalu poin singkat. Terbaru di atas.

## 2026-12-19 — Batch 05 / order engine + payment (sandbox)

- Migrasi `20261218170000_orders_payment`: `Order`, `OrderLine`, `Payment`, `OrderEvent` (trigger append-only `order_event_no_update_delete` & `order_event_no_truncate`), `WebhookEvent`, `OutboxJob`.
- Order engine (`server/orders/*`, `lib/orders/rules.ts`): token publik deterministik `deriveOrderToken(idempotencyKey)` + `publicTokenHash` (`timingSafeEqual`, D-028), state machine `transitionOrder()` (`FOR UPDATE` + `ALLOWED_TRANSITIONS` + `OrderEvent` + `OutboxJob`), `createOrder()` (idempoten, server-side `quoteMethod`, `409 PRICE_CHANGED`, charge gateway di luar transaksi DB), Turnstile opsional (D-029).
- Adapter `PaymentGateway` & `SANDBOX_FAKE` (HMAC-SHA256 webhook verification, non-production only), webhook idempoten `WebhookEvent` (`ON_HOLD` saat nominal dibayar berbeda), job `expireDueOrders()` & `reconcilePendingPayments()`, worker `pg-boss` (`apps/worker/src/index.ts`, `@rd/worker`) + `/api/internal/jobs`.
- Storefront `/[locale]/order/[invoice]?t=` (`OrderView`): QR SVG + corner pulse (`qrcode`), VA monospace + salin + akordeon m-Banking/ATM, e-wallet deeplink, kode retail, countdown & stepper (P1–P6), SSE (`/api/orders/[invoice]/stream`) + fallback polling 5 dtk, simulator non-prod (`simulate-pay`).
- CMS: **Metode pembayaran** (`/cms/payments/methods` CRUD + bulk + CSV + audit `PaymentMethod`) dan **Pesanan** (`/cms/orders`, `/cms/orders/action`, `/cms/orders/[id]` Odoo-style status bar & tab Ringkasan/Pembayaran/Linimasa, masking WA `maskPhone`, CSV).
- Perbaikan saat verifikasi: kontras `text-ash` → `text-fog` di panel QRIS (axe WCAG 2 AA), E2E VA memakai kode `VA_BCA`, `RecordHistory`/`recordHistory` mendukung `PaymentMethod` → `suppliers.manage`.
- Tes: unit 118/118, integrasi 35/35 (`orders.test.ts` 7 baru), E2E 169/169 (+1 dilewati by design, `PW_WORKERS=1`). Screenshot `design/screenshots/05-*.png` (11 layar).

## 2026-12-16 — Batch 04 / auth & akun pengguna

- Better Auth 1.7.30: daftar email + password dengan verifikasi OTP, masuk password / OTP email, lupa password, Google bila dikonfigurasi, 2FA TOTP + kode cadangan, sesi + cabut. Rate limit auth per IP & per email. Email dev ke kotak surat lokal `/id/dev/mail`, production SMTP (D-024). Migrasi `auth_init`.
- Halaman `/auth/*` (masuk, daftar, verifikasi, lupa, reset, 2FA) id/en; `?next=` aman. Header: tombol Masuk → menu akun.
- `/account` dari sesi (DEMO D-022 dihapus): ringkasan jujur, ID game nyata (maks 20, urungkan), profil, ganti password, sesi aktif, 2FA aktif/nonaktif; PIN "belum tersedia" (OI-14).
- CMS: login asli + 2FA wajib + sesi 12 jam, ditolak bila tidak diundang/nonaktif (D-025, menggantikan D-019). Pengaturan › Pengguna CMS (Owner): undang via email, peran, aktif, guard diri sendiri & Owner terakhir, audit. Seed: 5 akun CMS demo dengan password + TOTP diketahui (D-026).
- Checkout pengguna login: WA/email terisi, pilih ID tersimpan, `?id=` dari akun, "Simpan ID ini" opt-in (D-027).
- Perbaikan: `?next=` layout akun (header `x-rd-path`), dialog 2FA batal (guard `onClose` Dialog), terlempar ke halaman masuk setelah rotasi token (`cookies()`), nama tombol menu akun (axe), build gagal tanpa `BETTER_AUTH_SECRET` (fase build dikecualikan).
- Tes: unit 112/112, integrasi 28/28 (auth 11 baru), E2E 155/155 (+1 dilewati by design). Screenshot `design/screenshots/04-*`.

## 2026-12-13 — Batch 03 / halaman produk & checkout UI

- Rute `/[locale]/topup/[slug]`: header produk (C1), 5 langkah (C2), form akun dinamis + cek ID sandbox (C3–C5), grid nominal (C6/C7), metode bayar akordeon dengan total per opsi + "Termurah" + batas min/maks (C10/C11), promo (jujur belum tersedia), kontak WA/email.
- Ringkasan sticky dengan total rolling (C8/C9), daftar langkah belum lengkap (C13), tombol Beli (C12), bar + sheet mobile (C14/C15), dialog konfirmasi + S&K (C16), Bayar → `POST /api/orders` 501 jujur (C17). Tab info + 6 game terkait.
- DB: model `PaymentMethod` + migrasi `payment_methods` (CHECK constraint), seed 11 metode DEMO (D-023). API `POST /api/account-check` (rate limit, cache, timeout; SANDBOX_FAKE mati di production).
- Perbaikan: teardown integrasi mengembalikan `search_path`; kontras teks kecil ash → fog; E2E `workers` 4 (antrean PGlite).
- Tes: unit 100/100, integrasi 17/17, E2E 147/147 (+1 dilewati by design) termasuk axe + reduced motion checkout. Screenshot `design/screenshots/03-topup-*`.

## 2026-12-13 — Halaman akun & admin HTML menyatu dengan toko (di luar batch)

- `design/akun/index.html` (sebelumnya `preview-akun`): dashboard akun satu file (data DEMO sama dengan 01A), 6 halaman via hash route, interaksi filter/isi saldo/hapus+urungkan/2FA/PIN/sesi, responsif.
- `design/mockup.html`: setelah Masuk, tombol header jadi avatar + nama dengan dropdown profil (Akun saya, Pesanan, Saldo, Poin, ID game, Pengaturan, Keluar) → `akun/#…`; status masuk diingat antarhalaman (`localStorage`).
- Halaman akun: dropdown yang sama + Kembali ke toko, logo/cari ke toko, tanpa status masuk → ke form masuk toko lalu lanjut ke akun; Top up ID tersimpan → checkout game di toko dengan ID terisi.
- Bar "MOCKUP — pilih layar" disembunyikan (header menempel di atas); tampil lagi untuk demo internal dengan `?mockup` di URL.
- `design/admin/index.html` → `/admin/`: halaman masuk admin (DEMO) → layar CMS mockup dengan URL tetap `/admin/`; header CMS dapat **Lihat toko** + **Keluar**; `/#cms` tanpa status admin → halaman masuk admin.
- Dicek Playwright desktop 1366 + iPhone 13 dengan susunan folder VPS (`site/index.html`, `site/akun/`, `site/admin/`): alur masuk → akun → toko → top up → keluar, dan masuk admin → CMS → refresh → lihat toko → keluar, lulus tanpa error konsol.

## 2026-12-12 — Batch 02 / katalog + CMS shell

- DB: `prisma dev` lokal (D-016); migrasi `catalog_init` + `audit_append_only` (trigger tolak UPDATE/DELETE/TRUNCATE); seed DEMO `npm run db:seed:dev`.
- CMS gaya roc_tax: shell (navbar, sidebar lipat, drawer mobile, palet Ctrl K), ListPage (cari, facet, grup + subtotal, aksi massal, ekspor CSV), FormPage (baca/edit, tab, pager, riwayat), Wizard, Combobox, FormField + bantuan ⓘ, CodeLabel.
- CRUD Kategori, Game (bilingual + upload gambar, D-017), Skema input akun, Grup SKU, SKU (harga per tier manual/markup + pembulatan + guard rugi, D-015), Banner (jadwal WIB), log audit.
- Izin server per peran (09 §5) + audit di transaksi yang sama; login CMS sementara via sesi dev (D-019).
- Beranda toko dari DB (`force-dynamic`, D-018); flash sale & lanjutkan top up disembunyikan sampai ada data nyata.
- Perbaikan: tombol Lanjut terakhir wizard ikut submit (butuh `key`), field teks opsional yang absen dianggap `required`, akses FS storage men-trace seluruh proyek di build, facet puluhan opsi → select (D-021), data uji E2E bocor ke beranda → teardown mengarsipkan.
- Infra: CI dengan Postgres 17 + migrate + seed + tes integrasi; `.gitattributes` (LF); `.env.example` diperbarui.
- Tes: unit 48/48, integrasi 17/17 (schema `rd_test`, D-020), E2E 86/86 termasuk axe 4 halaman CMS.

## 2026-12-12 — Batch 01A / pratinjau dashboard akun (DEMO)

- `/account` + orders, balance, points, game-ids, settings dari `fixtures/account.ts` berlabel DEMO (D-022); production 404 kecuali build dengan `RD_ACCOUNT_PREVIEW=1`.
- Keamanan: dialog 2FA TOTP (QR contoh + kunci + kode 6 digit), PIN transaksi (tolak PIN lemah & konfirmasi beda, `lib/pin.ts`, OI-14), sesi aktif, hapus akun.
- Hapus ID tersimpan dengan animasi A3 + toast "Urungkan" (Toast kini mendukung aksi). Tanggal WIB `formatDateWib`/`formatDateTimeShortWib`.
- Tes: unit 56/56, E2E akun 30/30 (1440 + 390, axe, reduced motion). Screenshot di `design/screenshots/account-preview/`.

## 2026-12-11 — Batch 01 / design system & storefront shell

- Token literal dari `design/tokens.css` → `globals.css` + `@theme inline`; keyframes 08 di `motion.css`; Lexend variable + JetBrains Mono self-host.
- Komponen UI: Button (4 varian + danger-solid, loading C17, ready C12), TextField (checking C3, error C5), SegmentedTabs (keyboard, H8), Tag, Dialog (native, C16), Toast (G6), Skeleton (G7), EmptyState, RollingNumber (C8), CountUp (H9), Countdown (H3), CodeBadge (P3).
- Store shell: header sticky (G1), footer, pemilih bahasa gaya mockup, transisi halaman (G2). Beranda dari fixture: banner carousel (H1/H2), lanjutkan top up, flash sale (H3/H4), terlaris, kategori + GameCard (H5–H8), angka kepercayaan (H9). `/dev/ui` non-production.
- Verifikasi: Lexend tanpa `tnum` → sel digit tetap (D-013). axe: harga coret ash → fog (D-014), nama tombol bahasa diawali teks terlihat (WCAG 2.5.3).
- Tes: unit 34/34 (format uang, i18n, guard), E2E 58/58 (beranda, tab, reduced motion, axe ×3 halaman, /dev/ui).

## 2026-12-11 — Batch 00 / bootstrap

- Monorepo npm (`apps/web` Next 16.5 + Tailwind 4, `apps/worker` stub), TS strict, ESLint 10 + Prettier, Prisma 7 (tanpa model), Vitest, Playwright, `compose.yaml` (loopback), `.env.example`, CI GitHub Actions.
- i18n `/id` `/en` dengan kamus bertipe; `/` → cookie `rd_locale` → Accept-Language → `id`; pemilih bahasa mempertahankan path & query.
- Perbaikan: `<html lang>` tidak ikut berganti saat pindah bahasa → root layout dipindah ke `app/[locale]/` (D-011), 404 global + 404 per bahasa, metadata per bahasa.
- Tes: unit 25/25, E2E 24/24 (desktop 1440 + mobile 390).

## 2026-12-11 — Setup DeepSeek

- Launcher `scripts/claude-deepseek.ps1` (Aria Router), model dikunci, auto-compact 160k, hook pengaman di `.claude/hooks/`, `design/tokens.css`, `core_docs/14_DEEPSEEK_PLAYBOOK.md`, `progress/CURRENT_TASK.template.md`.

## 2026-12-11 — Perencanaan

- Dokumen awal dibuat: `CLAUDE.md`, `core_docs/00–13`, `progress/`, `design/mockup.html`, `.claude/commands/`.
- Keputusan D-001 s.d. D-009 dicatat (termasuk font Lexend, palet, gaya CMS roc_tax).
