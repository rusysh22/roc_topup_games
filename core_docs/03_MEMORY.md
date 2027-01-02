# 03 — MEMORY: Rusydani Diamond (ingatan proyek yang tahan lama)

> File ini adalah "otak jangka panjang" agent. Dibaca pertama di setiap sesi. Diperbarui di akhir setiap batch. Ringkas, faktual, tanpa rahasia.

## Identitas produk (tidak berubah)

- Nama: **Rusydani Diamond**. Platform top up game & produk digital, pasar Indonesia.
- Bahasa: `id` default, `en` opsional. Mata uang IDR, zona waktu bisnis Asia/Jakarta, DB UTC.
- Visual: dark-only storefront; hijau neon `#39FF7A` (aksi/sukses), hitam `#0A0B0A`, putih `#F2F5EF`, merah peach `#FF6B5C` (diskon/error). Font **Lexend** (mono JetBrains Mono untuk kode). Chamfer, tanpa pill/gradien/glass/emoji. Detail: `07_DESIGN_SYSTEM.md`.
- CMS: pola Odoo-style dari `roc_tax` (ListPage/FormPage/Wizard + Kanban). Detail: `09_CMS_SPEC.md`.
- Stack: Next.js App Router, TS strict, Tailwind v4, Postgres + Prisma, Better Auth, pg-boss, Vitest, Playwright.

## Aturan bisnis permanen

- Uang = `BigInt` Rupiah, persen = basis poin. Harga dikunci di `OrderLine` saat order dibuat.
- Level harga: COMMON (tamu + pengguna terdaftar) dan RESELLER (D-053). Harga Reseller tidak boleh di atas Common. API reseller hanya untuk RESELLER.
- Akun internal (`User.internal`, `Order.internal`): tidak dihitung omzet, laba, dashboard, dan beranda; tetap ada di rekonsiliasi, laporan supplier, dan laporan manual (D-054).
- Batas beli mingguan per SKU dihitung per akun dan per ID game, reset Minggu 00.00 WIB (D-056).
- Password akun hasil migrasi (bcrypt lama) diterima saat masuk lalu di-hash ulang (D-051). PIN boleh dilewati saat masuk, wajib saat bayar pakai saldo (D-052).
- Status order hanya via `transitionOrder()` + `OrderEvent` append-only.
- Pesanan yang memakai poin tidak mendapat poin; satu rumus `pointsForNet` untuk tampilan dan server (D-073).
- Kirim dan refund memakai uang yang benar-benar diterima (`Payment.paidAmount`), bukan `order.total`. Pembelian yang hasilnya belum pasti tidak dibeli ulang (D-075).
- Tabel keuangan dikunci trigger dan disegel HMAC (D-076). Jangan mengubahnya dengan SQL langsung: pemeriksaan keutuhan akan melaporkannya. Tes memakai `tests/integration/guards.ts`.
- Saldo & poin hanya via ledger append-only dengan row lock; refund default ke saldo.
- Webhook gateway/supplier: verifikasi signature dari raw body + idempotensi `WebhookEvent`.
- Gateway & supplier lewat adapter; gateway belum dipilih → `SANDBOX_FAKE` non-production. Supplier: `LAPAKGAMING` (D-058) dan `JOSJIS` (D-057), belum diuji dengan kunci asli. Adapter supplier nyata tidak boleh mengembalikan `FAILED` bila hasilnya tidak pasti.
- Tidak menyimpan password akun game. Game login: pelanggan bayar di web, data login lewat WhatsApp admin, selalu masuk antrean manual (D-055).

## Fakta terverifikasi

- 2026-12-11: Referensi UI yang dipelajari: maplecgg.com (beranda, halaman gift skin), codashop.com (halaman Mobile Legends). Kelemahan yang dihindari tercatat di `02_PRD.md` §1.
- 2026-12-11 (npm registry, terpasang & teruji Batch 00): next 16.5.1, react 19.3.1, tailwindcss 4.3.5, prisma/@prisma/client 7.10.1 (tag `latest` = 8.0.0-rc → dihindari), zod 4.6.7, typescript 5.9.3, eslint 10.16.0, eslint-config-next 16.5.1, prettier 3.10.2, vitest 5.1.2, @playwright/test 1.66.0, node lokal 24.15.0.
- 2026-12-11 (terpasang Batch 01): @fontsource-variable/lexend 5.3.1, @fontsource/jetbrains-mono 5.3.1, lucide-react 1.90.0, @axe-core/playwright 4.14.1.
- 2026-12-19 (npm, terpasang Batch 05): pg-boss 12.43.0 di `@rd/worker`.
- 2026-12-16 (terpasang Batch 04): better-auth 1.7.30, nodemailer 10.6.7, qrcode 1.5.4.
- 2026-12-11 (fontTools, file woff2): Lexend tidak punya `tnum` → D-013.
- 2026-12-27: Vitest "failed to find the runner" / "reading 'config'" muncul bila folder kerja shell memakai huruf drive kecil (`c:`). Jalankan dari jalur `C:`.
- 2026-12-27 (terpasang): bcryptjs 3.0.3 di `@rd/web`.
- (Isi di sini hanya hal yang sudah dicek dari sumber resmi. Sertakan tanggal & sumber.)

## Status saat ini

### Fase sekarang

- 2026-12-12: Batch 02 selesai — DB katalog (Prisma + `prisma dev`), CMS shell + 6 modul CRUD katalog dengan izin server & audit append-only, beranda toko dari DB. Belum ada order/pembayaran/auth penuh. Dikerjakan Claude Opus 5.5 (D-010).
- 2026-12-12: Batch 01A (sisipan, D-022) selesai — pratinjau dashboard akun dengan data DEMO untuk calon klien (dikerjakan paralel dengan Batch 02, digabung setelah Batch 02 ditutup).
- 2026-12-13: Batch 03 selesai — halaman produk `/topup/[slug]` + checkout UI lengkap (cek ID sandbox, total per metode, konfirmasi). Tombol Bayar jujur membalas 501; belum ada order/pembayaran (Batch 05).
- 2026-12-16: Batch 04 selesai — Better Auth nyata (toko + CMS), `/account` dari sesi (DEMO dihapus), Pengguna CMS + 2FA wajib, checkout terisi untuk pengguna login.
- 2026-12-19: Batch 05 selesai — Order engine + payment sandbox (`SANDBOX_FAKE`), `/[locale]/order/[invoice]?t=` (QR/VA/e-wallet/retail, SSE + polling), `@rd/worker` (`pg-boss` `expire-order` + `reconcile-payment`), CMS Pesanan (all/action/detail, tanpa aksi fulfillment) & CRUD Metode pembayaran.
- 2026-12-19: Batch 06 selesai — Fulfillment & antrean manual (`SANDBOX_FAKE` 5 skenario, retry backoff `30s/2m/10m`, fallback supplier cadangan, callback webhook, sinkron harga + `LOSS_GUARD`, Kanban `/cms/orders/manual` wajib bukti, aksi Pesanan CMS, CRUD Supplier & Pemetaan SKU, layar P7/P8/PAY-09). Belum ada saldo/poin/auto-refund (Batch 07).

- 2026-12-28: Batch 13 berjalan — level Common/Reseller, akun internal, game login, batas beli, total poin di CMS; migrasi MapleCGG lolos gladi penuh (1.987 akun, 115.976 pesanan). Menunggu dump terakhir dan peninjauan harga Reseller oleh klien.

- 2026-12-31: CMS dirapikan ke satu fondasi (D-072). Layar CMS baru wajib memakai komponen di 09 §2.6 dan aturan data pelanggan di 09 §2.7.
- 2027-01-02: Feedback klien (D-073): label terjual, garis kartu nominal seragam, pesanan yang memakai poin tidak mendapat poin.
- 2027-01-02: Alur negatif, segel data, analitik web, riwayat serangan (D-075..D-077). Cakupan keamanan hanya aplikasi; pemantauan VPS belum ada.
- 2027-01-02: Skeleton tahap 1 (D-074). Tahap 2 belum: beranda, daftar harga, promo, berita.

### Batch selesai

- **00 Bootstrap & guardrails** (2026-12-11) — semua gerbang hijau, E2E 24/24. Laporan: `progress/batch_reports/00_BATCH_REPORT.md`.
- **01 Design system & storefront shell** (2026-12-11) — gerbang hijau, unit 34/34, E2E 58/58 (termasuk axe & reduced motion). Laporan: `progress/batch_reports/01_BATCH_REPORT.md`.
- **02 Katalog + CMS shell** (2026-12-12) — gerbang hijau, unit 48/48, integrasi 17/17, E2E 86/86. AC (game + SKU dari CMS langsung tampil di toko) terbukti E2E. Laporan: `progress/batch_reports/02_BATCH_REPORT.md`.

- **01A Pratinjau dashboard akun DEMO** (2026-12-12) — unit 56/56, E2E akun 30/30. Laporan: `progress/batch_reports/01A_BATCH_REPORT.md`.
- **03 Halaman produk & checkout UI** (2026-12-13) — unit 100/100, integrasi 17/17, E2E 147/147 (+1 dilewati by design). Model `PaymentMethod` (D-023). Harga coret & bantuan "?" ditunda (OI-15). Laporan: `progress/batch_reports/03_BATCH_REPORT.md`.
- **04 Auth & akun pengguna** (2026-12-16) — unit 112/112, integrasi 28/28, E2E 155/155 (+1 dilewati by design). D-024–D-027 (D-019 & D-022 digantikan). Laporan: `progress/batch_reports/04_BATCH_REPORT.md`.
- **05 Order engine + payment (sandbox)** (2026-12-19) — unit 118/118, integrasi 35/35, E2E 169/169 (+1 dilewati by design), worker `pg-boss` smoke OK. D-028–D-029. Laporan: `progress/batch_reports/05_BATCH_REPORT.md`.
- **06 Fulfillment & antrean manual (sandbox)** (2026-12-19) — unit 123/123, integrasi 42/42, E2E 183/183 (+1 dilewati by design). D-030. Laporan: `progress/batch_reports/06_BATCH_REPORT.md`.
- **07 Saldo, poin, tier & reseller** (2026-12-19) — unit 127/127, integrasi 49/49, E2E 191/192 (+1 dilewati by design). D-031–D-032. Laporan: `progress/batch_reports/07_BATCH_REPORT.md`.
- **08 Promo, flash sale & konten** (2026-12-19) — unit 130/130, integrasi 54/54, E2E 197/198 (+1 dilewati by design). D-033. Laporan: `progress/batch_reports/08_BATCH_REPORT.md`.
- **09 Notifikasi, lacak & ulasan** (2026-12-20) — unit 135/135, integrasi 57/57, E2E 201/202 (+1 dilewati by design). D-034. Laporan: `progress/batch_reports/09_BATCH_REPORT.md`.
- **10 Dashboard, laporan, rekonsiliasi** (2026-12-20) — unit 138/138, integrasi 61/61, E2E Batch 10 4/4 + axe/overflow bersih. D-035. Laporan: `progress/batch_reports/10_BATCH_REPORT.md`.
- **11 Hardening & launch readiness** (2026-12-20) — CSP/header, rate limit publik PRD §7.8, `/sitemap.xml` + `/robots.txt` + hreflang/OG, skip link WCAG, `db:verify-backup`, load test 524 order/mnt, runbook insiden (`15_LAUNCH_AND_RUNBOOK.md`). Unit 140/140, integrasi 61/61, E2E hardening 8/8. D-036. Laporan: `progress/batch_reports/11_BATCH_REPORT.md`.

- **12A Feedback klien tahap 1** (2026-12-20) — biaya metode, Email wajib + WA opsional berkode negara, menu profil ringkas, `/cms/setup-2fa` (QR/kunci langsung), toolbar ListPage. Unit 144/144, integrasi 59/61 (2 gagal lama). D-037–D-038. Laporan: `progress/batch_reports/12A_BATCH_REPORT.md`.

### Batch berikutnya

- **12B Feedback klien tahap 2** — OI-18..OI-22 (daftar harga, dashboard bulanan, CMS poin/redeem/edit pengguna, pop up kategori, captcha auth, opsi login, PIN). Lalu **rilis produksi** — seluruh batch engineering MVP (00–11) selesai; menunggu keputusan/kredensial open items P0/P1 pemilik (`OI-01..05`, `OI-09`, `OI-12`, `OI-17`).

### Blocker / menunggu keputusan pemilik

- OI-01 dokumen + PIN + signature key LinkQu, OI-02 kunci supplier di server, OI-03 penyedia WhatsApp (lihat `13_DECISIONS_AND_OPEN_ITEMS.md`). Tidak memblokir Batch 01–06.
- OI-05 aset game: pemilik menaruh artwork judul nyata di `static/img/` (2026-12-12) — jangan dipakai sebelum ada keputusan izin.

## Catatan kerja (gotcha) — tambahkan saat ditemukan

- Vitest gagal memuat semua berkas ("failed to find the runner") bila dijalankan dari folder dengan huruf drive `c:`; jalankan dari `C:\...`.
- `2026-12-11` — DeepSeek via Aria Router pernah disiapkan (`scripts/claude-deepseek.ps1`) tapi **tidak dipakai lagi** (D-010). Mode auto Claude Code tidak bisa jalan lewat router pihak ketiga. Jangan pernah menampilkan/menyalin isi `key-deepsek`.
- `2026-12-11` — Next 16: middleware bernama `src/proxy.ts` (export `proxy`). `params`/`cookies()`/`headers()` asinkron. Dokumentasi versi terpasang ada di `node_modules/next/dist/docs/` — baca itu, bukan ingatan.
- `2026-12-11` — Root layout = `app/[locale]/layout.tsx` (D-011). Jangan tambah `app/layout.tsx`. Locale di server component: `import { locale } from "next/root-params"`. Tipe root-params dibuat `next typegen` → skrip `typecheck` web menjalankannya dulu.
- `2026-12-11` — Halaman `/id` `/en` SSG. Hook `useSearchParams` di komponen klien memaksa Suspense/CSR dan menggagalkan build; baca `window.location.search` di event handler bila cukup.
- `2026-12-11` — Prisma 7: konfigurasi CLI di `prisma.config.ts` (tidak memuat `.env` otomatis; dimuat manual di file itu). Client di-generate ke `apps/web/src/generated/prisma` (di-gitignore) → jalankan `npm run db:generate` setelah clone.
- `2026-12-11` — Worker dijalankan langsung `node src/index.ts` (Node 24 strip types), tanpa tsx/build. Hanya sintaks TS yang bisa di-strip (tanpa enum/namespace).
- `2026-12-11` — Komponen UI di `apps/web/src/components/ui/`, store di `components/store/`, layout di `components/layout/`. Katalog semua state: `/id/dev/ui` (404 di production). Data beranda dari `src/fixtures/home.ts` — Batch 02 ganti sumbernya, bentuk tipe dipertahankan.
- `2026-12-11` — Token: `globals.css` = salinan literal `design/tokens.css` + `@theme inline` (palet default Tailwind DIHAPUS lewat `--color-*: initial`, jadi `text-white`/`bg-black` tidak ada; pakai `text-bone`, `bg-void`, dst.). Keyframes di `motion.css`. Utilitas: `.cf/.in`, `.chamfer-btn`, `.chamfer-cover` (12px), `.digit-cell`, `.art-1…6` (placeholder sampul), `.grid-texture`, `.skeleton`.
- `2026-12-11` — Tautan ke rute yang belum ada lewat `localePath()` (`src/lib/routes.ts`) — satu-satunya cast `Route` untuk typedRoutes. Di production, prefetch ke rute itu memberi 404 di konsol sampai rutenya dibuat (wajar).
- `2026-12-11` — Uang di UI diformat `formatMoney(bigint, locale)` (`src/lib/format.ts`, manual tanpa Intl agar server = klien). Karakter ★ ✓ terblokir guard emoji → pakai ikon lucide (`Star`, `Check`).
- `2026-12-11` — Komponen JS yang beranimasi wajib cek reduced motion sendiri bila memakai timer/`animationend` (CSS global memendekkan animasi jadi 1ms → event datang instan). Contoh: Toast memakai timer, bukan `animationend`.
- `2026-12-11` — Playwright mengirim `Accept-Language: en-US` → redirect dari `/` mengarah ke `/en` kecuali tes mengatur header/cookie sendiri.

- `2026-12-12` — **DB lokal = `prisma dev --name rd`** (D-016). Satu database fisik, semua koneksi TCP berbagi satu sesi PGlite: koneksi paralel → error 08P01/34000 → `DATABASE_POOL_MAX=1`; `search_path` bisa tertinggal dari koneksi lain (mis. `rd_test`) → SQL mentah wajib `"schema"."Tabel"`. Migrasi baru: `npx prisma migrate diff` (DB sekarang → `prisma/schema.prisma`, keluaran `--script`) disimpan sebagai `prisma/migrations/<timestamp>_<nama>/migration.sql` → `npm run db:deploy`. Cek flag via `npx prisma migrate diff --help`. `db:migrate` (migrate dev) tidak jalan.
- `2026-12-12` — `.env` ada di root monorepo; `apps/web/next.config.ts` memuatnya manual (Next hanya membaca `.env` di `apps/web`). Klien Prisma lazy (Proxy di `server/db.ts`) → build tidak butuh DB.
- `2026-12-12` — Tes: unit `npm test` (tanpa DB), integrasi `npm run test:integration` (schema `rd_test`, D-020), E2E butuh `db:deploy` + `db:seed:dev` dulu; teardown E2E mengarsipkan game "Uji Game …". `expect.timeout` 15 dtk karena dev server + 1 koneksi.
- `2026-12-12` — Pola CMS: layanan di `server/catalog/*` (`mutate()` → kode error, audit di transaksi yang sama, `assertCan`), server action `.bind(null, id, locale)` + `useActionState`. Nilai/fungsi untuk server JANGAN diekspor dari berkas `"use client"` (contoh: `skus/sku-values.ts`). Daftar: `Promise.all`, bukan `$transaction([...])` (D-021).
- `2026-12-12` — Zod: field teks opsional memakai `text()` (kunci absen = `""`); kode error = kunci `cms.errors.*`. Uang dari form lewat `money` (hapus pemisah → BigInt).
- `2026-12-12` — Wizard: tombol "Lanjut" dan "Buat" butuh `key` berbeda, kalau tidak React memakai ulang elemen `<button>` dan klik Lanjut terakhir ikut men-submit form.
- `2026-12-12` — Akses FS dinamis di server (storage) wajib diberi `/*turbopackIgnore: true*/`, kalau tidak build standalone men-trace seluruh proyek.
- `2026-12-12` — `.gitattributes` memaksa LF; checkout Windows lama bisa CRLF → `npm run format` menormalkan.
- `2026-12-12` — Toast menerima `action: { label, onClick }` (mis. "Urungkan"). PIN divalidasi `lib/pin.ts` (format/lemah/konfirmasi) — server tetap wajib hash (OI-14).
- `2026-12-12` — Server standalone (`node .next/standalone/apps/web/server.js`) mengganti nama proses jadi `next-server`; hentikan dengan PID, bukan `pkill -f server.js`. Salin `.next/static` ke standalone sebelum menjalankan.
- `2026-12-13` — Checkout: rumus biaya/total di `lib/checkout/totals.ts` (klien + server, Batch 05 wajib hitung ulang di server). Cek ID lewat `server/fulfillment/account-check.ts` (adapter `AccountChecker`; SANDBOX_FAKE: field pertama berawalan `000` = tidak ditemukan). `POST /api/orders` sengaja 501 sampai Batch 05. Rate limit in-memory `server/rate-limit.ts`; `clientIp` percaya `x-forwarded-for` → proxy production wajib menimpanya.
- `2026-12-13` — E2E: `workers` dibatasi 4 (`PW_WORKERS` untuk override). Default 9 worker mengantre di satu sesi PGlite → login CMS timeout. Gejala "makin banyak gagal tiap run" = antrean DB, bukan bug; cek dengan `--workers=1`.
- `2026-12-13` — Teardown tes integrasi mengembalikan `search_path` ke `public`; sebelumnya `db:deploy` setelah tes integrasi bisa mendarat di `rd_test` (error P2021 tabel tidak ada saat seed).
- `2026-12-13` — Kelas `.cf` di `globals.css` di luar `@layer` → utilitas `hover:` Tailwind kalah; pakai aturan CSS (`.cf.is-pickable:hover`). Playwright menganggap `aria-disabled` tidak enabled → klik perlu `force: true` (tombol Beli C13 sengaja tetap bisa diklik).
- `2026-12-13` — `text-ash` hanya untuk placeholder/nonaktif: teks informasi kecil (mis. daftar metode di kepala grup) dan `<select>` kosong gagal kontras axe → `text-fog`. `next build` mengubah `apps/web/next-env.d.ts` (path `.next/types`) — kembalikan, jangan di-commit.
- `2026-12-16` — Auth: `server/auth.ts` (Better Auth), sesi toko `server/user-session.ts` (`currentUser`/`requireUser(locale, next)`), CMS `server/session.ts` `resolveCmsAccess()` → `server/cms-auth.ts` (`requireActor`). UI memanggil `auth.api.*` dari server action; plugin `nextCookies` wajib terakhir.
- `2026-12-16` — Ganti password, aktif/nonaktif 2FA, verifikasi TOTP **merotasi token sesi**. Render ulang di respons yang sama hanya melihat token baru lewat `cookies()`, bukan `headers()` → `currentSession` membangun header Cookie dari `cookies()`. Jangan ubah ke `headers()` saja.
- `2026-12-16` — Path asli untuk `?next=` di layout: `proxy.ts` menaruh header `x-rd-path` (`PATH_HEADER`), dibaca `requestedPathWithin()`. Layout tidak tahu path anaknya tanpa ini.
- `2026-12-16` — `Dialog` (native `<dialog>`): event `close` juga terpicu saat induk menutup lewat prop `open` → `onClose` hanya dipanggil bila masih `openRef.current`. Tanpa itu transisi dialog A → B batal.
- `2026-12-16` — `.sr-only` global di `globals.css` di luar `@layer` mengalahkan `min-[…]:not-sr-only`. Untuk teks yang hanya terlihat di desktop pakai dua span (sr-only + `aria-hidden hidden min-[601px]:inline`). Nama tombol harus memuat teks terlihat (axe `label-content-name-mismatch`) → jangan `aria-label` yang berbeda dari isi.
- `2026-12-16` — React 19: form `action` mereset field tak terkontrol setelah aksi selesai (termasuk gagal) → tes E2E mengisi ulang semua field sebelum kirim ulang.
- `2026-12-16` — Akun CMS dev: owner@/ops@/cs@/finance@/content@demo.local, password + rahasia TOTP di `lib/auth/dev-credentials.ts` (D-026); seed mencetak URI otpauth. E2E: `signInCms(page, "owner")` (cache cookie per worker), `signUpVerified` + `isolateIp(page)` (x-forwarded-for acak agar rate limit auth tidak saling kena antar worker). Email dev dibaca dari `.data/mail` (`/id/dev/mail`).
- `2026-12-16` — `next build` berjalan dengan NODE_ENV=production dan memuat modul server saat mengumpulkan data halaman → validasi env yang melempar error harus mengecualikan `NEXT_PHASE=phase-production-build` (contoh `lib/auth/secret.ts`).
- `2026-12-16` — Vitest kadang gagal "failed to find the runner" / semua file 0 tes saat build atau dev berat berjalan bersamaan → jalankan ulang sendiri sebelum mencari bug.
- `2026-12-12` — Di container cloud, versi Playwright proyek (1.66) ≠ browser terpasang: jalankan E2E dengan `launchOptions.executablePath: "/opt/pw-browsers/chromium"` lewat config lokal yang tidak di-commit.
- `2026-12-19` — Order engine (Batch 05): `deriveOrderToken(idempotencyKey)` memakai HMAC deterministik agar request paralel mengembalikan token identik; `SANDBOX_FAKE` & `/simulate-pay` mati total di production; `dev-outbox` E2E (`tests/e2e/helpers/auth.ts`) membaca file JSON langsung sehingga 4 worker paralel kadang menemui file yang belum selesai ditulis (`PW_WORKERS=1` bersih); `PaymentMethod` di CMS membutuhkan mapping `ENTITY_PREFIX` di `record-history.tsx` dan izin `suppliers.manage` di `audit-log.ts`.
- `2026-12-19` — Saldo & poin (Batch 07): `getStoreSettings(client = db)` wajib menerima `tx` saat dipanggil di dalam `db.$transaction` karena `DATABASE_POOL_MAX=1` PGlite akan deadlock 5 dtk jika query `db` paralel terpisah; teardown E2E (`global-teardown.ts`) menganonimkan akun uji yang memiliki `WalletEntry`/`PointEntry` agar trigger append-only `rd_reject_mutation()` tidak memblokir pembersihan; `<Toast>` memakai `<div>` (bukan `<ol>` > `<li role=status>`) untuk lolos aturan axe `only-listitems`; `seed-dev.ts` menyalin aset `static/img/` ke `.data/media/{games,banners}`.
- `2026-12-19` — Promo, flash sale & konten (Batch 08): jalankan dev server selalu via `npm run dev -w @rd/web` agar `process.cwd()` = `apps/web` sehingga `.data/{mail,media}` cocok dengan `tests/e2e/helpers/auth.ts`; aksi wizard Flash Sale redirect langsung ke daftar karena tidak ada halaman detail `[id]`; `store.spec.ts` mengharuskan `FlashSale` aktif kosong secara default di `seed-dev.ts`.
- `2026-12-20` — Notifikasi, lacak & ulasan (Batch 09): palet Tailwind hanya menyediakan `--volt` / `--peach` (tidak ada `amber`, kelas tak dikenal membuat `<Star>` hanya outline tanpa isi); div rating bintang butuh `role="img"` agar `aria-label` lulus axe `aria-prohibited-attr`; Next merender `<div role="alert" id="__next-route-announcer__">` tersembunyi sehingga E2E galat form wajib memakai `form [role='alert']`; `dispatchDueOutboxJobs()` memisahkan antrean fulfillment dan `notify`.
- `2026-12-20` — Dashboard, laporan, rekonsiliasi (Batch 10): elemen grid berisi tabel (`overflow-x-auto`) atau `<pre overflow-auto>` wajib `min-w-0` dan `tabIndex={0}` agar viewport `390px` tidak overflow dan lolos axe `scrollable-region-focusable`; komponen `ConfirmDialog` harus menyertakan `"blocked"` dalam `hasMessage`; import `"server-only"` bersama file util `check.ts` pada unit test Vitest memakai path relatif (`../../lib/checkout/account`), karena alias `@/` hanya aktif di `vitest.integration.config.ts`.
- `2026-12-20` — Hardening (Batch 11): `proxy.ts` wajib mengecualikan `sitemap.xml` dan `robots.txt` agar tidak diarahkan ke `/id/sitemap.xml`; `rd_reject_mutation()` mencegah `DELETE` pada `Order` yang memiliki `OrderEvent`, sehingga skrip `load-test-orders.mjs` menandai order uji dengan `CANCELLED` (bukan `DELETE`); E2E `AxeBuilder` di halaman animasi stagger (`GameCard`) butuh tunggu singkat ~500ms agar elemen selesai fade-in ke `Bone`/`Fog` kontras penuh.

## Kebersihan memori (WAJIB)

- Jangan simpan password, API key, token, nomor WA/email pelanggan asli, atau data transaksi nyata di file ini maupun dokumen lain.
- Hapus/ubah catatan yang terbukti salah; jangan menumpuk duplikat.
- Detail panjang ditaruh di batch report; di sini cukup 1–2 baris + rujukan.
