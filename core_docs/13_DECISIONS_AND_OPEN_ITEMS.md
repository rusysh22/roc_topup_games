# 13 — Keputusan & Open Items

Format keputusan: `D-NNN — judul (tanggal, oleh)` + alasan + dampak. Jangan hapus keputusan lama; tandai "Digantikan oleh D-xxx".

## Keputusan

- **D-001 — Nama produk "Rusydani Diamond"** (2026-12-11, pemilik).
- **D-002 — Storefront dark-only; palet hijau neon / hitam / putih / merah peach** (2026-12-11, pemilik). Hijau = aksi/sukses, peach = diskon/error. Tidak ada warna status ketiga di storefront; "menunggu" dibedakan dengan animasi.
- **D-003 — Font Lexend** (2026-12-11, pemilik). Satu keluarga untuk semua teks, self-host variable font. JetBrains Mono hanya untuk nomor VA/invoice/kode. Menggantikan usulan awal Barlow.
- **D-004 — Larangan gaya "AI slop"** (2026-12-11, pemilik): tanpa pill, gradien ungu, glassmorphism, emoji ikon, format generik. Ditegakkan oleh `design-guard.test.ts`.
- **D-005 — CMS meniru pola roc_tax (Odoo-style ListPage/FormPage/Wizard)** (2026-12-11, pemilik). Ditambah Kanban untuk antrean manual.
- **D-006 — Bilingual ID (default) + EN** (2026-12-11, pemilik).
- **D-007 — Checkout tamu diizinkan** (2026-12-11, usulan PRD). Login opsional untuk konversi lebih tinggi.
- **D-008 — Refund default ke saldo** (2026-12-11, usulan PRD). Refund ke rekening via Finance manual.
- **D-009 — pg-boss (Postgres) sebagai job queue, tanpa Redis di MVP** (2026-12-11, usulan arsitektur).
- **D-010 — Pengembangan dilanjutkan dengan Claude Opus 5.5, bukan DeepSeek; dikerjakan per batch** (2026-12-11, pemilik). Launcher DeepSeek (`scripts/claude-deepseek.ps1`, `.claude/deepseek-settings.json`, `14_DEEPSEEK_PLAYBOOK.md`) disimpan tapi tidak dipakai. Hook di `.claude/hooks/` tetap relevan sebagai referensi aturan.
- **D-011 — Root layout di `app/[locale]/layout.tsx`** (2026-12-11, Batch 00). `<html lang>` selalu dari segmen URL; pindah bahasa = pindah root layout = muat ulang penuh (layout biasa tidak di-render ulang pada navigasi klien, sehingga `lang` sempat salah). URL tanpa rute → `app/global-not-found.tsx` (`experimental.globalNotFound`).
- **D-013 — Angka berubah memakai sel digit lebar tetap** (2026-12-11, Batch 01). Lexend 5.3.1 terverifikasi TIDAK punya fitur `tnum` (lebar digit 0,500–0,620em), jadi `tabular-nums` tidak berefek. RollingNumber, CountUp, dan Countdown membungkus tiap digit dengan `.digit-cell` (0,62em = digit terlebar).
- **D-014 — Harga coret memakai `--fog`, bukan `--ash`** (2026-12-11, Batch 01). axe menandai `--ash` (3,3:1) gagal WCAG AA; harga asli adalah info penting (dasar diskon). 07 §3.1 & §7 diperbarui. `--ash` tetap hanya untuk teks nonaktif/placeholder.
- **D-012 — Versi stack Batch 00** (2026-12-11). Next 16.5.1, React 19.3.1, Tailwind 4.3.5, Prisma 7.10.1 (bukan 8.0 RC), TypeScript 5.9.3 (peer `eslint-config-next@16` `<6.1`), ESLint 10, Vitest 5.1.2, Playwright 1.66.0, Node ≥24. Detail di `03_MEMORY.md`.
- **D-015 — Harga SKU: mode MANUAL atau MARKUP per tier** (2026-12-12, Batch 02). Markup = basis poin + nominal Rupiah per tier: `harga = roundUp(modal + ceil(modal × bp / 10000) + flat, pembulatan)`, pembulatan ∈ {1, 100, 500, 1000}. Server selalu menghitung ulang dari modal. Guard rugi: harga ≥ modal, Reseller ≤ Member ≤ Publik. Modal naik melewati harga → SKU nonaktif `LOSS_GUARD` + audit.
- **D-016 — Postgres lokal = `prisma dev` (PGlite)** (2026-12-12, pemilik: "pakai prisma dev"; menutup OI-11). Satu database fisik dan satu sesi bersama: `DATABASE_POOL_MAX=1`, migrasi lewat `migrate diff` + `migrate deploy` (tanpa shadow DB → `migrate dev` tidak jalan), SQL mentah wajib schema-qualified. CI memakai Postgres 17 sungguhan. `compose.yaml` tetap tersedia.
- **D-017 — Storage gambar: adapter disk lokal** (2026-12-12, Batch 02). `STORAGE_DIR` (default `.data/media`), disajikan `/api/media/*`, tipe dicek dari magic bytes, maks 2 MB. Antarmuka `putImage`/`getObject`/`mediaUrl` dipertahankan agar adapter S3/MinIO bisa menggantikan saat deploy (Batch 11).
- **D-018 — Beranda storefront `force-dynamic`** (2026-12-12, Batch 02). Membaca DB setiap request; perubahan CMS langsung tampil (AC Batch 02). Strategi cache/revalidasi dievaluasi di Batch 11 dengan data beban nyata.
- **D-019 — Login CMS sementara via sesi dev** (2026-12-12, Batch 02). Pilih pengguna seed di `/cms/login`; cookie `rd_cms` HMAC, 8 jam, hanya bila `NODE_ENV ≠ production`. Diganti Better Auth + 2FA di Batch 04.
- **D-020 — Tes integrasi di schema `rd_test`** (2026-12-12, Batch 02). Karena PGlite hanya satu database, tes memakai schema terpisah yang di-drop + dimigrasi ulang tiap run (`tests/integration/global-setup.ts`); data dev di `public` tidak disentuh.
- **D-021 — Konvensi daftar CMS** (2026-12-12, Batch 02). Query daftar (rows + count) via `Promise.all` lewat pool, bukan `$transaction([...])` (Prisma memuat relasi paralel pada satu koneksi transaksi). Facet > 8 opsi dirender sebagai select, bukan chip. Label enum lewat `CodeLabel`/`i18n/codes.ts`, label field lewat `i18n/fields.ts`.
- **D-022 — Pratinjau dashboard akun dengan data DEMO (Batch 01A)** (2026-12-12, pemilik). Calon klien meminta preview dashboard akun; UI `/account` dibangun lebih awal dari `fixtures/account.ts` berlabel DEMO, aksi tanpa backend memberi toast "mode demo". Production 404 kecuali build dengan `RD_ACCOUNT_PREVIEW=1`. Batch 04/07 mengganti sumber data, flag dihapus.
- **D-023 — Model `PaymentMethod` masuk di Batch 03** (2026-12-13, pemilik: "sudah merge, lanjut batch 03" — rencana disetujui tanpa koreksi). Checkout butuh total per metode, jadi tabel metode bayar (grup QRIS/E-Wallet/VA/Retail, biaya `feeFlat` + `feeBp`, ditanggung pembeli/toko, batas min/maks pada **total**, `maxAmount` 0 = tanpa batas, kedaluwarsa) dibuat sekarang dengan seed DEMO. Rumus di `lib/checkout/totals.ts`, dipakai klien & server. CRUD CMS tetap Batch 05.

### Ditunda dari Batch 02 (bukan keputusan baru, hanya penjadwalan)

- CRUD Supplier + supplier cadangan per SKU → Batch 06. Kanban CMS → Batch 06. Tema terang CMS → belum dijadwalkan. Cache beranda → Batch 11 (D-018).

## Open items

| ID | Prioritas | Pertanyaan | Memblokir |
|---|---|---|---|
| OI-01 | P0 | Payment gateway mana? (Xendit / Midtrans / Tripay / Duitku / lain) + akun sandbox | Adapter nyata Batch 05, rilis |
| OI-02 | P0 | Supplier H2H mana? (Digiflazz / VIP Reseller / Apigames / lain) + akses dev | Adapter nyata Batch 06, rilis |
| OI-03 | P1 | Penyedia WhatsApp API (resmi Meta Cloud API / BSP / gateway lain)? | Notifikasi WA Batch 09 |
| OI-04 | P0 | Badan usaha, alamat, NPWP untuk footer & invoice; pendaftaran PSE Komdigi | Rilis publik |
| OI-05 | P1 | Kebijakan aset game (logo/cover): sumber resmi & izin. 2026-12-12: pemilik menaruh artwork judul nyata di `static/img/` — belum dipakai; perlu konfirmasi izin & cara pakai (cover di CMS vs seed) | Rilis publik |
| OI-06 | P1 | Refund untuk pembeli tamu: buat akun otomatis via OTP WA, atau refund manual saja? | Batch 07 |
| OI-07 | P2 | Reseller: biaya aktivasi berapa / persetujuan manual? | Batch 07 (bisa diatur di CMS) |
| OI-08 | P2 | Aturan poin final (persen per kategori, nilai tukar, kedaluwarsa) | Batch 07 (bisa diatur di CMS) |
| OI-09 | P2 | Domain & hosting produksi | Batch 11 |
| OI-10 | P2 | Ambang order besar untuk review fraud | Batch 10 (setting CMS) |
| OI-12 | P2 | `output: "standalone"` membuat `npm run start` (`next start`) memberi peringatan; server produksi seharusnya `node .next/standalone/apps/web/server.js` + salin `public`/`.next/static`. Putuskan bersama target hosting | Batch 11 (deploy), terkait OI-09 |
| ~~OI-11~~ | — | ~~Postgres lokal untuk development~~ → **ditutup 2026-12-12: `prisma dev` (D-016)** | — |
| OI-13 | P2 | Data uji E2E di DB dev diarsipkan otomatis (bukan dihapus). Perlu skrip reset DB dev (`db:reset:dev`)? | Tidak memblokir |
| OI-14 | P1 | PIN transaksi (diminta calon klien, sudah ada di pratinjau akun D-022): masuk scope MVP? Diminta saat bayar saldo / ubah keamanan / penarikan? Batas salah sebelum dikunci? Hash di server | Batch 04/07 |
| OI-15 | P2 | Harga coret per SKU (kolom harga pembanding) + gambar bantuan "?" per field akun (contoh letak ID). Mockup memakainya, skema belum punya kolomnya → Batch 03 tidak menampilkannya. Tambah kolom + form CMS kapan? | Tidak memblokir (usul: Batch 08) |

## Ide nanti (bukan scope sekarang)

- Leaderboard pembeli bulanan, misi harian, referral (fase 2).
- PWA + push notification.
- API reseller H2H keluar.
- Sound effect opsional di layar sukses (default mati).
