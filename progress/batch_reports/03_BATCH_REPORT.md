# Batch 03 — Halaman produk & checkout UI (tanpa bayar)

| | |
|---|---|
| Tanggal | 2026-12-13 |
| Status | ✅ Selesai |
| Branch / commit | `master`, belum di-commit (menunggu pemilik) |

## Tujuan

Halaman `/[locale]/topup/[slug]` (PRD §6.3): isi data akun → pilih nominal → pilih metode bayar → promo → kontak, dengan total akurat per metode, lalu tombol Bayar memanggil endpoint yang **jujur** membalas `NOT_IMPLEMENTED`. Belum ada order dibuat. Animasi C1–C17, hormati reduced motion.

## Implemented

- [x] Model `PaymentMethod` (D-023) + migrasi dengan CHECK biaya/batas/kedaluwarsa; seed 11 metode DEMO (biaya literal dari mockup).
- [x] Loader produk `getProduct(slug, tier)`: hanya game ACTIVE, SKU aktif yang punya harga tier; grup kosong dibuang; maks 2 badge terlaris. Game terkait (kategori sama dulu).
- [x] Cek ID `POST /api/account-check` (kontrak 10 §2.2 `checkAccount`): adapter SANDBOX_FAKE (mati di production, nickname bertanda "Sandbox"), rate limit 20/menit/IP, cache 10 menit, timeout 8 dtk; hasil FOUND / NOT_FOUND / INVALID / UNSUPPORTED / UNAVAILABLE / RATE_LIMITED.
- [x] Total per metode (`lib/checkout/totals.ts`, dipakai klien & server): `fee = feeFlat + ceil(subtotal × feeBp / 10000)` BigInt, 0 bila ditanggung toko; min/maks pada total; "Termurah" = total terendah (seri → yang pertama).
- [x] Header produk (C1), langkah 1–5 dengan status Lengkap (C2), form akun dinamis dari skema + validasi saat blur (C5) + cek ID debounce 600 ms (C3) → nickname typewriter (C4); game tanpa cek ID → checkbox konfirmasi wajib.
- [x] Grid nominal (C6/C7), grup bayar akordeon (C10/C11) dengan total + "Termurah" + alasan nonaktif min/maks (peach).
- [x] Promo: field + pesan jujur "belum tersedia" (Batch 08). Kontak: WA dinormalisasi `62…`, email opsional.
- [x] Ringkasan sticky (C8/C9, total rolling), daftar langkah belum lengkap + kedip (C13), tombol Beli ready-sweep (C12); bar mobile (C14) + sheet drag (C15); dialog konfirmasi (C16) + S&K + persetujuan wajib untuk produk manual / tanpa cek ID; tombol Bayar loading (C17) → `POST /api/orders` → 501 → pesan "Pembayaran belum aktif. Pesanan belum dibuat dan kamu tidak ditagih."
- [x] Tab info (Cara top up / S&K dari konten game / Ulasan = state kosong jujur), 6 game terkait, slug tidak ada / draft → 404.
- [ ] Harga coret + persen diskon pada kartu nominal — **tidak dibuat**: skema belum punya kolom harga pembanding (OI-15). Tidak dikarang.
- [ ] Tombol "?" contoh letak ID di field akun — **tidak dibuat**: skema input akun belum punya gambar bantuan (OI-15).

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261213090000_payment_methods/` — enum `PaymentGroup`, `FeePaidBy`, model `PaymentMethod`.
- `prisma/seed-dev.ts` — 11 metode bayar DEMO.
- `apps/web/src/server/catalog/product.ts` — loader produk + game terkait.
- `apps/web/src/server/checkout/payment-methods.ts` — daftar metode aktif (gateway tidak diekspos).
- `apps/web/src/server/fulfillment/{types,sandbox-fake,account-check}.ts` — antarmuka `AccountChecker`, adapter fake, layanan cek ID.
- `apps/web/src/server/rate-limit.ts` — rate limit jendela tetap in-memory + `clientIp`.
- `apps/web/src/app/api/account-check/route.ts`, `apps/web/src/app/api/orders/route.ts` — endpoint.
- `apps/web/src/lib/checkout/{totals,account,content}.ts` — hitung total, validasi akun/WA/email, baris konten.
- `apps/web/src/app/[locale]/(store)/topup/[slug]/page.tsx` — rute.
- `apps/web/src/components/store/checkout/*` — 13 komponen (header, sub-tab, step, akun, nominal, bayar, ringkasan, bar mobile, dialog, tab info, terkait, checkout).
- `apps/web/src/i18n/messages/checkout-{id,en}.ts` (+ disambungkan di `id.ts`/`en.ts`).
- `apps/web/src/components/ui/text-field.tsx` — prop `invalid` (tanda error tanpa teks).
- `apps/web/src/styles/globals.css` — hover `.cf.is-pickable`, ikon `.gem` dari mockup.
- `tests/unit/checkout-totals.test.ts` (16), `tests/unit/checkout-account.test.ts`, `tests/unit/i18n.test.ts` (kunci bersama), `tests/e2e/topup.spec.ts` (16 skenario × 2 viewport), `tests/integration/global-setup.ts` (teardown kembalikan `search_path`).
- `playwright.config.ts` — `workers` dibatasi 4 (override `PW_WORKERS`).
- `design/screenshots/03-topup-*.png` — 12 screenshot QA.

## Migrations

Ya — `20261213090000_payment_methods` (CREATE TYPE ×2, CREATE TABLE `PaymentMethod`, 3 CHECK constraint, index `active, group, sortOrder`).

## Env baru

- Tidak ada.

## Security

- **Uang**: semua BigInt; biaya basis poin dibulatkan ke atas dan diuji (termasuk nilai > 2^53). Total di klien hanya tampilan; server Batch 05 wajib menghitung ulang dari DB (fungsi yang sama di `lib/checkout/totals.ts`).
- **Tidak ada sukses palsu**: `POST /api/orders` memvalidasi body (Zod) + wajib header `idempotency-key` 16–64 karakter + rate limit 10/menit, lalu selalu membalas 501 `NOT_IMPLEMENTED`. Tidak ada order tercipta.
- **Cek ID**: respons hanya status + nickname (tanpa data mentah supplier); adapter SANDBOX_FAKE ditolak di production dan nickname-nya bertanda "Sandbox" di UI; input dibatasi 64 karakter; rate limit 20/menit/IP.
- **Catatan deploy (OI-09/Batch 11)**: `clientIp()` mempercayai nilai pertama `x-forwarded-for`. Di production reverse proxy WAJIB menimpa header itu, kalau tidak rate limit bisa dilewati dengan memalsukan header. Rate limit in-memory per proses — cukup untuk satu instance; multi-instance butuh store bersama.

## Verification

```
npm run format:check     → All matched files use Prettier code style!
npm run lint             → bersih
npm run typecheck        → bersih
npm test                 → 100/100 lulus (7 file)
npm run test:integration → 17/17 lulus
npm run build            → sukses (rute /[locale]/topup/[slug], /api/account-check, /api/orders)
npx playwright test      → 147 lulus, 1 dilewati, 0 gagal (desktop-1440 + mobile-390)
```

Catatan cakupan / tes yang dilewati dan alasannya:

- 1 dilewati = tes C13 (klik Beli saat belum lengkap) di mobile-390: di mobile tombol Beli baru muncul setelah nominal dipilih, jadi skenario itu khusus desktop. Validasi field di mobile tetap teruji di alur penuh.
- Saat pertama dijalankan, `design-guard` gagal (karakter ✓ di komentar `step.tsx`) dan axe menemukan kontras: teks 11px `text-ash` di kepala grup bayar + select kosong. Diperbaiki ke `text-fog` (ash hanya untuk placeholder/nonaktif, sejalan D-014).
- E2E CMS sempat gagal timeout (login > 20 dtk) setelah 32 tes Batch 03 ditambahkan: 9 worker paralel (default = setengah dari 18 CPU) mengantre di satu sesi PGlite (D-016). Dibuktikan dengan `--workers=1` → CMS 28/28. Perbaikan: `workers: 4` di config, bukan menaikkan timeout. Dua run penuh berikutnya: 146/1 flaky (kompilasi dingin `/id/account`, lulus 90/90 saat diulang) lalu 147/147 bersih.

## Visual QA (batch UI)

- 1440px: `design/screenshots/03-topup-empty-1440.png`, `03-topup-filled-1440.png`, `03-topup-confirm-1440.png`, `03-topup-result-1440.png`. Layout 8fr/4fr, ringkasan sticky, header produk + 2 jaminan.
- 390px: `03-topup-empty-390.png`, `03-topup-filled-390.png`, `03-topup-sheet-390.png`, `03-topup-confirm-390.png`, `03-topup-result-390.png`, `03-topup-notfound-390.png`. Tanpa overflow horizontal (0 px), bar bawah + sheet.
- State lain: `03-topup-en-min-amount.png` (EN, Alfamart nonaktif "Minimum IDR 20,000"), `03-topup-manual-agree.png` (Bayar terkunci sampai setuju S&K).
- Checklist anti-slop `07` §2: lulus (`design-guard` hijau; tanpa pill/gradien/glass/emoji; ikon lucide).
- Reduced motion: lulus (E2E: tidak ada animasi berjalan > 150 ms di checkout).
- axe WCAG 2.1 AA: 0 pelanggaran di `/id/topup/arena-legends` dan `/en/topup/mythic-quest` (terisi), dua viewport.

## Keputusan dibuat

- **D-023** — model `PaymentMethod` diperkenalkan di Batch 03 (dibutuhkan untuk total per metode); CRUD CMS-nya tetap Batch 05. Disetujui pemilik: "sudah merge, lanjut batch 03" (2026-12-13). Juga dicatat di 13.

Penyesuaian kecil (bukan keputusan pemilik, dicatat agar tidak dianggap karangan):

- Jaminan header hanya "Pembayaran aman" + "Dana kembali bila gagal". "CS 24 jam" dari mockup **dihilangkan** karena belum ada layanan CS yang bisa dibuktikan.
- Delivery manual ditulis "Manual · diproses tim kami", bukan estimasi waktu dari mockup.
- Rating, angka terjual, poin didapat: tidak ditampilkan (belum ada data nyata).
- Kuantitas (qty) per nominal belum didukung (selalu 1).
- Logo metode bayar = kotak teks dari `logoKey`/nama, bukan gambar (belum ada aset resmi, OI-05).

## Open items

- **OI-15 (baru, P2)** — Harga coret per SKU (kolom harga pembanding) dan gambar bantuan "?" per field akun: butuh kolom skema + form CMS. Usul: kerjakan di Batch 08 (promo/konten) atau sisipan kecil sebelum rilis.
- OI-09 / Batch 11 — reverse proxy wajib menimpa `x-forwarded-for` (lihat Security).
- OI-01 / OI-02 tetap: gateway & supplier nyata (adapter fake sekarang).

## Next batch

Batch 04 — Auth & akun pengguna.
