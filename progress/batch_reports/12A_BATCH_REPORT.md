# Batch 12A — Feedback klien tahap 1 (checkout, menu profil, setup 2FA CMS, toolbar daftar CMS)

| | |
|---|---|
| Tanggal | 2026-12-20 |
| Status | ✅ Selesai (tahap 1 dari feedback `Feedback-Website_Maple_Top_Up.pdf`) |
| Branch / commit | `master` (belum di-commit) |

## Tujuan

Menindaklanjuti feedback klien yang langsung terlihat pembeli & admin: info biaya metode bayar,
kontak Email wajib + WhatsApp opsional berkode negara, menu profil ringkas, QR/kunci 2FA langsung
tampil saat login CMS pertama, dan control panel daftar CMS yang lebih rapi (halaman Pesanan).

## Implemented

- [x] **Biaya metode bayar tampil sebelum nominal dipilih** — "Biaya 0,7%", "Biaya Rp 4.000", "Biaya 1,5% + Rp 1.000", atau "Tanpa biaya" (`feeRuleText`, `lib/checkout/totals.ts`).
- [x] **Kontak: Email wajib + WhatsApp opsional** dengan pemilih kode negara (+62 default; 17 negara). Pengguna login: keduanya terisi dari akun. Pop up konfirmasi kini menampilkan Email & WhatsApp (pop up konfirmasi kedua sendiri sudah ada sejak Batch 03).
- [x] API `POST /api/orders`: `email` wajib & valid; `whatsapp` opsional (E.164 tanpa `+`, +62 tetap aturan Indonesia). Rate limit per nomor → per email bila nomor kosong. Batas promo per pengguna tamu memakai email bila nomor kosong. Cek fraud "akun baru order besar" tidak lagi mencocokkan nomor kosong.
- [x] **Lacak pesanan**: verifikasi pakai 4 digit akhir WhatsApp **atau** email pesanan (karena WhatsApp opsional).
- [x] **Menu profil ringkas**: avatar + nama + level, lalu Akun saya · Pesanan saya · Isi saldo · Pengaturan · Keluar.
- [x] **2FA login CMS pertama**: login CMS dengan akun tanpa 2FA langsung membuat rahasia TOTP (password yang baru diketik) dan membuka `/cms/setup-2fa` — QR, tab **Masukkan kunci** (kunci dikelompokkan 4 karakter + Salin), tautan **Buka langsung di aplikasi autentikator** (`otpauth://`), verifikasi kode, lalu 10 kode cadangan (Salin semua / Unduh .txt) → Masuk ke CMS. Bila sudah masuk dari toko, cukup konfirmasi password sekali di halaman yang sama.
- [x] **Toolbar ListPage CMS (semua daftar)**: chip filter aktif di dalam kotak cari (klik untuk hapus), menu **Filter** & **Kelompokkan** (dengan angka filter aktif), rentang + pager di kanan atas; aksi massal hanya muncul bila ada baris; sel tabel tidak membungkus (tabel bisa digeser di HP).

## Belum dikerjakan (masuk tahap berikutnya — lihat OI-18..OI-21)

Sudah ada di kode, perlu dicek ulang klien di server terbaru: footer, `/track` (cek pesanan), daftar/masuk/lupa password (OTP email), banner, flash sale, supplier, pesanan per status, laporan, pengaturan biaya % / flat + on/off metode bayar, markup % + flat per SKU.

Belum ada: halaman **Daftar harga**; **API reseller**; captcha di daftar/masuk; dashboard **per bulan** (pesanan, omzet, modal, total pengguna); pop up per kategori game; halaman CMS **poin pengguna** (dapat/pakai/sisa); daftar **redeem promo** per kode; edit profil pengguna (nama/email/WA/level) dari CMS; login pakai username; PIN transaksi (OI-14); affiliate, livechat, gateway internasional (eksplorasi).

## Files changed

- `apps/web/src/app/[locale]/cms/actions.ts` — `cmsSignInAction` (login CMS + buat rahasia TOTP).
- `apps/web/src/app/[locale]/cms/setup-2fa/{page,actions}.ts(x)` — halaman setup 2FA pertama kali.
- `apps/web/src/components/cms/totp-setup.tsx` — UI QR / kunci / tautan aplikasi / kode cadangan.
- `apps/web/src/server/two-factor-setup.ts` — baca rahasia TOTP tertunda & kode cadangan (dekripsi kunci Better Auth).
- `apps/web/src/server/{auth,cms-auth}.ts`, `cms/login/page.tsx` — `TOTP_ISSUER`, arahkan `needs2fa` ke `/cms/setup-2fa`.
- `apps/web/src/components/cms/{list-page,list-select}.tsx` — toolbar baru (`ToolbarMenu`).
- `apps/web/src/components/store/checkout/{checkout,payment-groups}.tsx`, `lib/checkout/{account,totals}.ts`, `components/ui/{text-field,code-badge}.tsx` — kontak & biaya.
- `apps/web/src/app/api/{orders,track}/route.ts`, `components/store/track-form.tsx`, `server/{fraud/check,promo/promo,orders/create}.ts` — WA opsional di server.
- `apps/web/src/components/layout/user-menu.tsx` — menu profil ringkas.
- `apps/web/src/i18n/messages/*` — teks id + en.
- Tes: `tests/unit/{checkout-account,i18n}.test.ts`, `tests/e2e/*` (email di payload/form, alur 2FA baru, menu ringkas).

## Migrations

Tidak (kolom `Order.email` sudah ada; `Order.phone` boleh string kosong).

## Env baru

Tidak ada.

## Security

- 2FA: rahasia TOTP tidak pernah disimpan di cookie/URL; dibaca server dari tabel `TwoFactor` (terenkripsi Better Auth) hanya untuk pemilik sesi yang belum memverifikasi. Verifikasi tetap lewat `auth.api.verifyTOTP` + rate limit. Halaman setup menolak sesi bukan pengguna CMS.
- Order: email divalidasi server; nomor kosong tidak dipakai sebagai kunci kecocokan (fraud, promo, rate limit).
- Lacak: galat tetap seragam `404 NOT_FOUND`; email dicocokkan persis (huruf kecil).

## Verification

```
typecheck (apps/web)   → bersih
eslint (apps/web/src)  → bersih
prettier --check       → bersih (file non-generated)
npm test               → 144/144 lulus
playwright (topup, checkout-account, orders, notifications-track-reviews, promo-flash-content,
            wallet-points, cms-auth, cms, auth) → 109 lulus + 1 skip; setelah perbaikan tes,
            ulang terisolasi lulus kecuali `topup.spec.ts:208` yang kena 429 rate limit IP
            dev server (tes yang sama dijalankan 4× dengan IP tetap 10.9.9.1 dalam satu jendela;
            hilang setelah dev server di-restart / jendela habis)
```

npm run test:integration → 59/61; 2 gagal di `dashboard-reports-fraud.test.ts` (ON_HOLD akun baru
                         & rekonsiliasi AMOUNT_MISMATCH) — gagal identik dengan perubahan server
                         batch ini di-stash, jadi sudah ada sebelumnya; perlu diselidiki terpisah.
