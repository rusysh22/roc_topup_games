# Tugas aktif — Batch 13: Fitur paket 360X (MapleCGG) — tahap A

> Ingatan kerja sesi. Disuntik ulang otomatis setelah compact/clear. Perbarui centang + hasil setiap selesai satu langkah.
> Status: BERJALAN (pemilik 2026-12-25: "tolong kerjakan saja sekarang")

## Tujuan batch
Mengerjakan fitur paket 360X yang belum ada di kode: transaksi terbaru (10 terakhir), live chat, bahasa Korea, importer migrasi pengguna/saldo/poin dari situs lama. Koneksi LinkQu & gateway internasional terblokir (lihat bawah).

## Rujukan wajib
- 02_PRD §6.10 (i18n), 04 DO/DON'T, 05 §5 keamanan, 07 design system, 09 CMS (Pengaturan toko), 10_PAYMENT_FULFILLMENT (adapter), design/tokens.css

## Sub-tugas
- [x] 1. Transaksi terbaru — 10 order SUCCESS terakhir, nama pembeli disamarkan, tanpa ID game/kontak; API publik rate-limited + blok di beranda; toggle di Pengaturan toko — AC: unit tes masker & bentuk data, tidak membocorkan PII
- [x] 2. Live chat — widget Tawk.to atau Chatwoot diatur dari CMS Pengaturan toko (penyedia + ID/URL), dimuat lazy di storefront saja, CSP mengizinkan host terkait hanya bila aktif — AC: tanpa setting = tidak ada script; unit tes builder CSP/URL
- [ ] 3. Bahasa Korea — locale `ko` untuk storefront (kamus ko, fallback ko→en, konten DB ko→en), hreflang/sitemap, CMS tetap id/en (`/ko/cms` → `/en/cms`) — AC: typecheck, unit tes resolve locale & fallback
- [ ] 4. Importer migrasi — `npm run migrate:legacy` dari CSV (users, saldo, poin): dry-run default, idempoten per ID lama, saldo/poin lewat ledger append-only (`WalletEntry`/`PointEntry`) dengan alasan MIGRASI, laporan rekonsiliasi (jumlah, total saldo, total poin) — AC: integration test bila DB tersedia, unit tes parser/validasi
- [ ] 5. Gerbang kualitas + dokumen penutup (laporan batch, memori, progres, changelog, 13_DECISIONS)

## Keputusan / koreksi pemilik di batch ini (kutip apa adanya)
- "tolong kerjakan saja sekarang ini terkait: Fitur ini belum ada di kode: koneksi LinkQu, gateway internasional, live chat, daftar 10 transaksi terakhir, versi Korea, dan skrip migrasi dari situs lama."
- Versi Korea "termasuk 15jt".

## Di luar scope (sengaja tidak dikerjakan)
- Adapter LinkQu: dokumentasi resmi tidak dapat diambil (docs.linkqu.id tidak resolve, linkqu.id 403) → aturan 04 DON'T #2, menunggu dokumen + kredensial sandbox dari pemilik/klien.
- Gateway internasional: penyedia belum dipilih klien (masih proses approval).
- Pemetaan skema DB situs lama: struktur belum diterima → importer memakai format CSV netral.
