# Batch 01A — Pratinjau dashboard akun (data DEMO)

| | |
|---|---|
| Tanggal | 2026-12-12 |
| Status | ✅ Selesai (pratinjau; data asli menyusul Batch 04 & 07) |
| Branch / commit | `claude/dreamy-maxwell-6gj4x5` |

## Tujuan

Batch sisipan atas permintaan pemilik (D-022): calon klien meminta preview dashboard akun user. Bangun UI `/account` lengkap (ringkasan, pesanan, saldo, poin, ID game, pengaturan + keamanan) dengan data contoh berlabel DEMO, tanpa backend, supaya bisa ditunjukkan sekarang dan dipakai ulang saat Batch 04/07 menyambungkan data asli.

## Implemented

- [x] `/[locale]/account` — ringkasan: saldo, poin (+ peringatan kedaluwarsa), tier, 5 pesanan terakhir, ID tersimpan (ACC-02)
- [x] `/account/orders` — riwayat + filter status SegmentedTabs, empty state (ACC-03)
- [x] `/account/balance` — saldo, pilih nominal isi saldo (min/maks, bigint), mutasi dengan saldo berjalan (ACC-05)
- [x] `/account/points` — poin + riwayat perolehan/penukaran/kedaluwarsa (ACC-06)
- [x] `/account/game-ids` — daftar ID (maks 20), hapus dengan animasi A3 + toast "Urungkan" (ACC-04)
- [x] `/account/settings` — profil, password, **2FA TOTP** (dialog QR contoh + kunci + kode 6 digit), **PIN transaksi** (validasi 6 digit, tolak PIN lemah, konfirmasi), sesi aktif (keluarkan), bahasa, hapus akun (ACC-07/08, OI-14)
- [x] Menu akun: vertikal di desktop, baris geser persegi di mobile (bukan pill), `aria-current`
- [x] Label DEMO di semua halaman akun; aksi tanpa backend memberi toast jujur "Mode demo" (tanpa sukses palsu)
- [x] Gate production: 404 kecuali dibuild dengan `RD_ACCOUNT_PREVIEW=1`
- [x] i18n `id` + `en` lengkap (`account.*`), tanggal WIB `formatDateWib` / `formatDateTimeShortWib`
- [x] Toast mendukung tombol aksi opsional (dipakai "Urungkan")
- [ ] Data asli (sesi, ledger, DB) — Batch 04 (auth) & Batch 07 (saldo/poin)
- [ ] Header "Masuk" belum berganti avatar + saldo saat login — Batch 04

## Files changed

- `apps/web/src/app/[locale]/(store)/account/**` — layout + 6 halaman
- `apps/web/src/components/account/` — `parts.tsx`, `account-nav.tsx`, `demo-action.tsx`, `orders-list.tsx`, `balance-topup.tsx`, `saved-ids.tsx`, `security-panel.tsx`
- `apps/web/src/fixtures/account.ts` — data DEMO (saldo & poin dihitung dari ledger contoh)
- `apps/web/src/lib/pin.ts` — validasi PIN (murni, siap dipakai server)
- `apps/web/src/lib/preview.ts` — flag pratinjau
- `apps/web/src/lib/format.ts` — format tanggal WIB singkat
- `apps/web/src/components/ui/toast.tsx` — aksi opsional
- `apps/web/src/i18n/messages/{id,en}.ts` — kunci `account.*`
- `tests/unit/account.test.ts`, `tests/unit/format.test.ts`, `tests/unit/i18n.test.ts`, `tests/e2e/account.spec.ts`
- `design/screenshots/account-preview/*.jpg` — 8 desktop (1440, @2x) + 3 mobile (iPhone 13)

## Migrations

Tidak.

## Env baru

- `RD_ACCOUNT_PREVIEW` — `1` = halaman akun DEMO ikut dibuild di production (untuk staging demo). Dibaca saat **build** karena halaman SSG. Dihapus setelah Batch 04.

## Security

- Tidak ada uang/status/webhook nyata yang disentuh. Uang di fixture `bigint`; saldo berjalan dihitung dari ledger contoh (diuji).
- PIN hanya divalidasi di klien untuk demo; implementasi nyata wajib hash di server (OI-14).
- Halaman akun `noindex` dan 404 di production tanpa flag (diverifikasi dengan server standalone).

## Verification

```
npm run lint           → bersih
npm run typecheck      → bersih (web + worker)
npm test               → 56/56 lulus (5 file)
npm run build          → sukses (dengan & tanpa RD_ACCOUNT_PREVIEW)
prettier --check (file batch ini) → bersih
npx playwright test tests/e2e/account.spec.ts → 30/30 lulus (desktop-1440 + mobile-390, termasuk axe & reduced motion)
npx playwright test (semua) → 66 lulus, 22 gagal — SEMUA tes beranda (store.spec/smoke), lihat catatan
Production standalone: tanpa flag → /id/account 404; dengan flag → 6 halaman × 2 bahasa 200; /dev/ui tetap 404
```

Catatan cakupan:

- `npm run format:check` global gagal pada ±57 file milik kode Batch 02 yang sudah ada sebelumnya (CMS, server/catalog, seed). Tidak disentuh di sini agar diff tetap fokus; file batch ini lolos prettier.
- 22 E2E beranda gagal karena sejak kode Batch 02 beranda membaca DB (tidak ada Postgres di lingkungan ini) dan tes Batch 01 masih mengharapkan data fixture lama (flash sale, dsb.). Bukan regresi batch ini → OI-14. — *sudah teratasi di Batch 02.*
- E2E dijalankan dengan config lokal sementara (Chromium container; versi Playwright terpasang berbeda), tidak di-commit.

## Visual QA (batch UI)

- 1440px: `design/screenshots/account-preview/desktop-01…08` — dicek manual; panel chamfer, satu aksi hijau per panel, status tanpa warna ketiga.
- 390px: `mobile-01/02/06` — tanpa overflow horizontal (diuji), harga tidak terpotong (diperbaiki), menu geser persegi.
- Checklist anti-slop 07 §2: lulus (`design-guard.test.ts` hijau; avatar satu-satunya `rounded-full`).
- Reduced motion: hapus ID instan (diuji E2E).

## Keputusan dibuat

- D-022 — Pratinjau dashboard akun dengan data DEMO sebelum Batch 02–04 selesai (pemilik).

## Open items

- OI-14 — PIN transaksi: masuk scope? Kapan diminta (bayar saldo, ubah keamanan, penarikan)? Berapa percobaan sebelum dikunci?
- ~~Status Batch 02 (sebelumnya dicatat sebagai OI-14)~~ — selesai: Batch 02 ditutup 2026-12-12 (lihat `02_BATCH_REPORT.md`), E2E beranda sudah memakai data DB dan CI punya Postgres.

## Next batch

Batch 03 — Halaman produk & checkout UI. (Saat digabung ke master, nomor keputusan dan open item disesuaikan: D-015 → D-022, OI-13 → OI-14, karena nomor lama sudah dipakai Batch 02.)
