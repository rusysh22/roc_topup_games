# Batch 04 — Auth & akun pengguna

| | |
|---|---|
| Tanggal | 2026-12-16 |
| Status | ✅ Selesai |
| Branch / commit | `master` (commit lokal; push oleh pemilik) |

## Tujuan

Auth nyata dengan Better Auth: email + password, OTP email, Google bila dikonfigurasi, verifikasi email, lupa password, sesi + cabut, 2FA TOTP (wajib untuk CMS). `/account` beralih dari data DEMO (D-022) ke sesi; ID game tersimpan nyata; CMS memakai auth nyata (menggantikan D-019) + menu Pengguna CMS; checkout terisi otomatis untuk pengguna yang masuk.

## Implemented

- [x] Better Auth 1.7.30 + Prisma adapter: model `User`, `Session`, `Account`, `Verification`, `TwoFactor`, `SavedGameId`; `CmsUser.userId` (unik, SetNull). Plugin `emailOTP` (verifikasi, masuk, reset), `twoFactor` (TOTP + kode cadangan), `nextCookies`. Rate limit auth sendiri (`limitAuth`: per IP ×3, per kunci 60 dtk; masuk 10, daftar 5) di atas rate limit bawaan.
- [x] Mailer: SMTP bila `MAIL_TRANSPORT=smtp`, selain itu kotak surat dev (`.data/mail`, dibaca di `/id/dev/mail`, hanya non-production). Production tanpa SMTP = error jujur. Template OTP + undangan CMS (id/en).
- [x] Halaman `/auth/sign-in|sign-up|verify|forgot|reset|two-factor` dengan semua state (kosong, loading, error per field, sukses), `?next=` hanya path internal (`safeNext`), tombol Google hanya bila `GOOGLE_*` diisi. Header: tombol Masuk → menu akun (nama + dropdown, placeholder saat memuat agar "Masuk" tidak berkedip).
- [x] `/account` dari sesi: ringkasan (saldo/poin 0 + keterangan jujur "tersedia setelah Batch 05/07"), pesanan/saldo/poin kosong yang jujur, ID game CRUD nyata (maks 20, terisolasi per pengguna, urungkan), pengaturan: profil, ganti password (cabut sesi lain), sesi aktif + cabut, 2FA TOTP (QR asli + kunci + kode cadangan) aktif/nonaktif, PIN "belum tersedia" (OI-14). Tanpa sesi → `/auth/sign-in?next=<path asli>`. `lib/preview.ts`, flag `RD_ACCOUNT_PREVIEW`, komponen DEMO dihapus.
- [x] CMS: `resolveCmsAccess()` dari sesi Better Auth → `CmsUser` (tautan otomatis lewat email **terverifikasi** yang belum tertaut). Tanpa undangan / nonaktif → ditolak dengan pesan + tombol ganti akun; 2FA belum aktif → `/account/settings?cms2fa=1`; sesi > 12 jam → `/cms/login?expired=1`. `/cms/login` = email + password → 2FA → CMS. Login dev D-019 + `CMS_SESSION_SECRET` dihapus.
- [x] Pengaturan › Pengguna CMS (Owner saja, `cms.users.manage`): ListPage (cari, facet peran/aktif) + FormPage; undang via email (surat undangan terkirim setelah commit), ubah peran, aktif/nonaktif. Guard: tidak bisa ubah peran/nonaktifkan diri sendiri, Owner aktif terakhir dilindungi (transaksi Serializable). Audit create/update/activate/deactivate + tab riwayat.
- [x] Seed dev: 5 akun CMS demo (owner@, ops@, cs@, finance@, content@demo.local) = akun Better Auth asli dengan password + rahasia TOTP diketahui (dienkripsi format Better Auth); seed mencetak URI otpauth. Override `SEED_CMS_PASSWORD` / `SEED_CMS_TOTP_SECRET`.
- [x] Checkout untuk pengguna login: WA & email dari profil, select "ID tersimpan" per game (+ "Isi manual"), `?id=` dari Akun › ID game langsung mengisi, opsi "Simpan ID ini ke akun" (opt-in) disimpan saat Bayar lewat `POST /api/account/game-ids`. Tamu tidak berubah.
- [ ] Login Google diuji dengan kredensial nyata — **tidak bisa**: butuh OAuth client dari pemilik. Tanpa env tombol tidak tampil.
- [ ] PIN transaksi — menunggu OI-14.

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261216090000_auth_init/`, `prisma/seed-dev.ts` (akun CMS demo).
- `apps/web/package.json` — `better-auth` 1.7.30, `nodemailer` 10.6.7, `qrcode` 1.5.4 (+ `@types/*`).
- Server: `server/auth.ts`, `server/auth-actions.ts`, `server/user-session.ts`, `server/session.ts` (ditulis ulang), `server/cms-auth.ts`, `server/cms-users.ts`, `server/account/game-ids.ts`, `server/mail/{transport,templates}.ts`, `server/audit-log.ts`.
- Lib: `lib/auth/{safe-next,schemas,secret,dev-credentials,cms-session}.ts`, `lib/user-agent.ts`, `lib/routes.ts`; `proxy.ts` (header `x-rd-path`).
- Rute: `api/auth/[...all]`, `api/account/game-ids`, `(store)/auth/*` (6 halaman + actions), `(store)/account/*` (layout, 6 halaman, `actions.ts`), `(store)/dev/mail`, `cms/login`, `cms/actions.ts`, `cms/(app)/settings/users/*`, `(store)/topup/[slug]/page.tsx`.
- Komponen: `components/auth/*`, `components/cms/cms-sign-in-form.tsx`, `components/layout/{user-menu,site-header,modules}.ts(x)`, `components/account/{profile-panel,saved-ids,security-panel,parts}.tsx`, `components/store/checkout/{checkout,saved-ids}.tsx`, `components/ui/dialog.tsx`. Dihapus: `lib/preview.ts`, `components/account/{demo-action,balance-topup,orders-list}.tsx`.
- i18n: `auth-{id,en}.ts`, `account-live-{id,en}.ts` (baru), `cms-*`, `checkout-*`, `id.ts`/`en.ts`, `codes.ts`, `fields.ts`.
- Tes: `tests/unit/auth.test.ts`, `tests/integration/auth.test.ts`, `tests/e2e/{auth,cms-auth,checkout-account}.spec.ts` (baru), `tests/e2e/{account,cms}.spec.ts`, `tests/e2e/helpers/auth.ts`, `tests/e2e/global-teardown.ts`, `tests/unit/i18n.test.ts`.
- `.env.example`, `design/screenshots/04-*.png` (22 berkas).

## Migrations

Ya — `20261216090000_auth_init`: tabel `User`, `Session`, `Account`, `Verification`, `TwoFactor`, `SavedGameId` (unik per pengguna + game + nilai), kolom `CmsUser.userId` unik dengan FK SetNull.

## Env baru

- `BETTER_AUTH_SECRET` (wajib di production, ≥ 32 karakter; development memakai kunci lokal), `BETTER_AUTH_URL`.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (opsional; kosong = Google tidak tampil).
- `MAIL_TRANSPORT` (`dev-outbox` | `smtp`), `MAIL_OUTBOX_DIR`; `SMTP_*` kini dipakai.
- `SEED_CMS_PASSWORD`, `SEED_CMS_TOTP_SECRET` (opsional, hanya seed dev).
- Dihapus: `CMS_SESSION_SECRET`, `RD_ACCOUNT_PREVIEW`.

## Security

- **Password & 2FA**: hash dan enkripsi oleh Better Auth; rahasia TOTP + kode cadangan terenkripsi dengan `BETTER_AUTH_SECRET`. Tidak ada rahasia di log, Git, atau `NEXT_PUBLIC_*`. Production tanpa kunci gagal saat start (bukan saat build).
- **Verifikasi email wajib** sebelum sesi dibuat; tautan CMS hanya lewat email terverifikasi (mencegah merebut undangan dengan mendaftarkan email orang lain).
- **Open redirect**: `?next=` hanya path internal di bawah locale (`safeNext`), diuji unit + E2E (`//evil`, `https://…`, `/\evil`).
- **CMS**: izin dicek di server (`assertCan`); non-Owner 403 di Pengguna CMS; 2FA wajib; sesi CMS 12 jam dari `createdAt` sesi; keluar CMS = keluar sesi.
- **IDOR**: semua query ID game memakai `userId` sesi; diuji integrasi (pengguna B tidak bisa baca/hapus milik A).
- **API simpan ID**: Origin harus sama (403), wajib sesi (401), Zod (400), batas 20 (409), rate limit 20/menit.
- **Rotasi token**: ganti password / 2FA merotasi sesi; `currentSession` membaca cookie dari `cookies()` agar render di respons yang sama memakai token baru.
- **Catatan**: TOTP Better Auth tidak menolak kode yang sama dipakai ulang dalam jendela 30 dtk (tidak ada proteksi replay). Rate limit tetap membatasi tebakan. `clientIp` mempercayai `x-forwarded-for` (lihat Batch 03, OI-09).

## Verification

```
npm run format:check     → All matched files use Prettier code style!
npm run lint             → bersih
npm run typecheck        → bersih
npm test                 → 112/112 lulus (8 file)
npm run test:integration → 28/28 lulus (katalog 17 + auth 11)
npm run build            → sukses
npx playwright test      → 155 lulus, 1 dilewati (C13 mobile, sama seperti Batch 03), 0 gagal
```

Catatan:

- Build pertama gagal: `next build` (NODE_ENV=production) memuat `server/auth.ts` saat mengumpulkan data halaman dan `resolveAuthSecret` melempar error karena `.env` dev tidak berisi kunci. Perbaikan: fase `phase-production-build` memakai kunci lokal (tidak ada yang ditandatangani saat build); runtime production tetap wajib kunci. Diuji unit.
- Vitest sesekali gagal "failed to find the runner" (semua file 0 tes) bila dijalankan bersamaan dengan build/dev berat; diulang sendiri → lulus. Bukan kegagalan tes.
- Bug yang ditemukan E2E dan diperbaiki: `?next=` dari layout akun selalu `/account` (kini path asli via `x-rd-path`); `Dialog` memanggil `onClose` saat induk sendiri menutup (transisi dialog 2FA batal); render ulang setelah rotasi token memakai cookie lama (terlempar ke halaman masuk); React 19 mereset form setelah aksi gagal (tes mengisi ulang semua field); nama tombol menu akun tidak memuat teks terlihat (axe `label-content-name-mismatch`), lalu `.sr-only` global mengalahkan `not-sr-only` responsif (dipisah jadi dua span).

## Visual QA (batch UI)

- 1440px & 390px: `design/screenshots/04-auth-sign-in-*`, `04-auth-sign-up-errors-*`, `04-account-overview-*`, `04-account-game-ids-*`, `04-account-settings-*`, `04-account-2fa-setup-*`, `04-topup-signed-in-*`, `04-header-menu-*`, `04-cms-login-*`, `04-cms-users-*`, `04-cms-user-form-*`.
- Tanpa overflow horizontal di 390; target sentuh tombol auth ≥ 44px (E2E).
- Checklist anti-slop `07` §2: lulus (`design-guard` hijau; tanpa pill/gradien/emoji; ikon lucide; kunci TOTP & kode cadangan memakai JetBrains Mono).
- Reduced motion: halaman akun teruji (E2E akun).
- axe WCAG 2.1 AA: 0 pelanggaran di halaman masuk/daftar, akun (ringkasan, ID game, pengaturan), checkout login, `/cms/login`, Pengguna CMS — dua viewport.

## Keputusan dibuat

- **D-024** — Auth = Better Auth; email dev lewat kotak surat lokal (`dev-outbox`), production wajib SMTP.
- **D-025** — Login CMS = akun Better Auth yang ditautkan ke `CmsUser` lewat email terverifikasi; 2FA wajib; sesi CMS 12 jam; pengguna CMS baru lewat undangan email (Owner). Menggantikan D-019.
- **D-026** — Akun CMS seed dev memakai password + rahasia TOTP yang diketahui (hanya non-production; bisa di-override env) agar E2E dan demo bisa masuk tanpa aplikasi autentikator.
- **D-027** — Status masuk di header diambil di klien (`/api/auth/get-session`) agar beranda tetap SSG/dinamis tanpa cookie di render server; ID tersimpan disimpan dari checkout hanya bila pengguna mencentang (opt-in).
- D-022 (pratinjau akun DEMO) **selesai digantikan**: data akun dari sesi.
- Dependensi baru `qrcode` (QR TOTP dirender di server action sebagai SVG, tanpa layanan pihak ketiga).

## Open items

- OI-14 (PIN transaksi) tetap terbuka — UI "belum tersedia".
- OI-13 diperbarui: teardown E2E kini juga **menghapus** akun uji `e2e-…@example.test` (+ `CmsUser`-nya).
- Baru, dicatat di 13: OI-16 (TOTP tanpa proteksi replay), OI-17 (kredensial Google OAuth + SMTP production).

## Next batch

Batch 05 — Order engine + payment (sandbox). Adapter gateway nyata menunggu OI-01.
