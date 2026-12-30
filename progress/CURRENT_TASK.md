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
- [x] 3. Bahasa Korea — locale `ko` untuk storefront (kamus ko, fallback ko→en, konten DB ko→en), hreflang/sitemap, CMS tetap id/en (`/ko/cms` → `/en/cms`) — AC: typecheck, unit tes resolve locale & fallback
  - Selesai: kamus `ko.ts` + `*-ko.ts` (storefront penuh, `cms` = kamus en), `contentLocale()` (ko → konten en untuk DB/kode/email/notifikasi), fallback penerjemah ko → en → id, format tanggal Korea, og:locale ko_KR, hreflang & sitemap ko, API order/track terima `ko`, pemilih bahasa ID|EN|KO (CMS tetap ID|EN), redirect `/ko/cms` → `/en/cms`. Unit 171 lulus; 2 integration gagal sudah ada sebelumnya (append-only trigger, KPI dashboard) — bukan dari perubahan ini.
- [ ] 4. Importer migrasi — `npm run migrate:legacy` dari CSV (users, saldo, poin): dry-run default, idempoten per ID lama, saldo/poin lewat ledger append-only (`WalletEntry`/`PointEntry`) dengan alasan MIGRASI, laporan rekonsiliasi (jumlah, total saldo, total poin) — AC: integration test bila DB tersedia, unit tes parser/validasi
  - Selesai 2026-12-27: tier lama (D-049), password lama + saran PIN/2FA (D-051, D-052). Selesai 2026-12-28: `migrate:maplecgg` katalog → pengguna → riwayat pesanan (D-050), lolos gladi. Dua akun lama masuk sebagai akun internal (D-054).
- [x] 4b. Keputusan klien 2026-12-28 (D-053..D-056): level Common/Reseller, akun internal, total poin di CMS, game login lewat WhatsApp, batas beli mingguan. Gladi ulang: 1.987 akun, 115.976 pesanan, cocok.
- [ ] 4c. Supplier JosJis Topup (D-057) dan Lapakgaming (D-058): adapter, pengaman beli ganda, dan tes selesai 2026-12-30. Sisa: kunci di server, pemetaan produk JosJis, uji pesanan nyata.
- [ ] 5. Gerbang kualitas + dokumen penutup (laporan batch, memori, progres, changelog, 13_DECISIONS)

## Keputusan / koreksi pemilik di batch ini (kutip apa adanya)
- "tolong kerjakan saja sekarang ini terkait: Fitur ini belum ada di kode: koneksi LinkQu, gateway internasional, live chat, daftar 10 transaksi terakhir, versi Korea, dan skrip migrasi dari situs lama."
- Versi Korea "termasuk 15jt".

## Di luar scope (sengaja tidak dikerjakan)
- Adapter LinkQu: dokumentasi resmi tidak dapat diambil (docs.linkqu.id tidak resolve, linkqu.id 403) → aturan 04 DON'T #2, menunggu dokumen + kredensial sandbox dari pemilik/klien.
- Gateway internasional: penyedia belum dipilih klien (masih proses approval).
- Pemetaan skema DB situs lama: struktur belum diterima → importer memakai format CSV netral.
