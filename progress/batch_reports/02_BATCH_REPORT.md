# Batch 02 — Katalog + CMS shell

|                 |                                                     |
| --------------- | --------------------------------------------------- |
| Tanggal         | 2026-12-12                                          |
| Status          | ✅ Selesai                                          |
| Branch / commit | `master`, belum di-commit (menunggu instruksi pemilik) |

## Tujuan

Migrasi katalog + AuditLog append-only, CMS shell gaya roc_tax (ListPage / FormPage / Wizard), CRUD katalog dengan izin di server + audit, login CMS sementara, beranda storefront dari DB, seed DEMO. **AC:** admin membuat game + SKU + harga → langsung tampil di storefront.

## Implemented

- [x] Migrasi `catalog_init` (Category, Game, AccountSchema, SkuGroup, Sku, SkuPrice, Supplier, SkuSupplier, Banner, Setting, CmsUser + `CmsRole`, AuditLog) + `audit_append_only` (trigger menolak UPDATE/DELETE/TRUNCATE).
- [x] CMS shell: beranda modul, navbar (breadcrumb, pindah bahasa, ke toko, keluar), sidebar (lipat, tersimpan), drawer mobile, palet perintah Ctrl K.
- [x] Pola standar: `ListPage` (cari, facet di URL, kelompokkan + subtotal, pilih banyak + aksi massal, ekspor CSV sesuai filter, pager), `FormPage` (mode baca/edit, status bar, tab, pager rekaman, peringatan belum disimpan, riwayat/chatter), `Wizard`, `Combobox` (ARIA), `FormField` + ⓘ bantuan dari `i18n/fields.ts`, label enum dari `i18n/codes.ts` (`CodeLabel`).
- [x] CRUD: Kategori, Game (field bilingual, upload sampul/ikon ke storage), Skema input akun (tabel baris 1–5 field), Grup SKU, SKU (harga per tier, mode manual/markup + pembulatan, guard rugi, aktif/nonaktif massal), Banner (jadwal WIB).
- [x] Izin di server (matriks 09 §5 di `server/policy.ts`) untuk setiap baca/tulis + ekspor; audit ditulis dalam transaksi yang sama dengan perubahan.
- [x] Login CMS sementara: sesi dev bertanda tangan HMAC (`rd_cms`, 8 jam), hanya aktif di luar production (D-019).
- [x] Beranda storefront membaca DB: banner aktif dalam jadwal, kategori berisi game, game ACTIVE dengan SKU aktif, terlaris, angka kepercayaan dari `Setting`. Flash sale & "lanjutkan top up" disembunyikan sampai ada data nyata (Batch 07/08).
- [x] `npm run db:seed:dev` — data DEMO idempoten (5 peran CMS, 10 game generik, 25 SKU, 3 banner).
- [x] Tes: unit pricing (14), integrasi CRUD + izin + audit + guard rugi + storefront (17), E2E CMS (14 × 2 viewport).
- [x] AC terbukti E2E: `cms.spec.ts` "buat game + SKU lewat wizard → langsung tampil di toko".

Ditunda dengan sengaja (dicatat di 13):

- CRUD Supplier & supplier cadangan per SKU → modul Supplier (Batch 06). Batch ini hanya supplier utama + modal.
- Tampilan Kanban CMS → Batch 06 (antrean manual).
- Tema terang CMS → belum dijadwalkan.
- Cache/revalidasi beranda → beranda `force-dynamic` (D-018); evaluasi ulang di Batch 11.

## Files changed

- `prisma/schema.prisma`, `prisma/migrations/20261211110000_catalog_init`, `…110100_audit_append_only`, `prisma/seed-dev.ts`
- `apps/web/src/server/` — `db.ts` (klien lazy, pool & schema dari env), `policy.ts`, `audit.ts`, `audit-log.ts`, `session.ts`, `cms-auth.ts`, `cms-actions.ts`, `storage.ts` (adapter disk), `catalog/*` (pricing, schemas, common, categories, account-schemas, games, sku-groups, skus, banners, storefront)
- `apps/web/src/app/[locale]/cms/**` — login, shell layout, beranda modul, 6 modul CRUD, audit
- `apps/web/src/app/api/media/[...key]`, `api/cms/export/[resource]`
- `apps/web/src/components/cms/*` — shell, palet, list/form/wizard, fields, combobox, code-label, record-history, forbidden
- `apps/web/src/components/store/*` + `app/[locale]/(store)/page.tsx` — tipe bersama, data DB
- `apps/web/src/i18n/` — `messages/cms-id.ts`, `cms-en.ts`, `fields.ts`, `codes.ts`
- `apps/web/src/lib/cms-url.ts`, `lib/format.ts` (tanggal WIB)
- Tes: `tests/unit/pricing.test.ts`, `tests/integration/*`, `vitest.integration.config.ts`, `tests/e2e/cms.spec.ts`, `tests/e2e/global-teardown.ts`, `tests/e2e/store.spec.ts`
- Infra: `.github/workflows/ci.yml` (service Postgres, migrate + seed, tes integrasi), `.env.example`, `.gitignore` (`.data/`), `.gitattributes` (paksa LF), `playwright.config.ts`, `vitest.config.ts`, `apps/web/next.config.ts`, `package.json` (skrip `db:deploy`, `db:seed:dev`, `test:integration`)
- Catatan: `prettier --write` menormalkan CRLF → LF di beberapa berkas lama (mis. `prisma.config.ts`); tidak ada perubahan isi.

## Migrations

Ya — `20261211110000_catalog_init`, `20261211110100_audit_append_only`. Dibuat dengan `prisma migrate diff` dan diterapkan dengan `prisma migrate deploy` (PGlite tidak mendukung shadow DB, D-016).

## Env baru

- `DATABASE_POOL_MAX` — ukuran pool koneksi; wajib `1` untuk `prisma dev`
- `DATABASE_SCHEMA` — schema Postgres alternatif (tes integrasi: `rd_test`)
- `CMS_SESSION_SECRET` — kunci HMAC sesi CMS (wajib ≥ 32 karakter di production)
- `STORAGE_DIR` — folder media lokal (default `.data/media`)

## Security

- **Uang:** semua harga `bigint`; markup dalam basis poin, dibulatkan ke atas (`roundUp`). Harga jual **dihitung ulang di server** dari modal saat simpan — nilai dari klien untuk mode markup diabaikan.
- **Guard rugi:** harga < modal ditolak saat simpan; urutan tier Reseller ≤ Member ≤ Publik ditegakkan; kenaikan modal di atas harga jual menonaktifkan SKU (`LOSS_GUARD`) + audit; aktivasi massal melewati SKU yang rugi.
- **Izin:** `assertCan` di setiap layanan (bukan hanya menyembunyikan menu). CS ditolak membaca/mengubah katalog; ekspor CSV 401 tanpa sesi, 403 tanpa izin.
- **Audit:** append-only di level DB (trigger), ditulis dalam transaksi yang sama; diuji bahwa UPDATE/DELETE/TRUNCATE gagal.
- **Sesi dev:** cookie HttpOnly + SameSite=Lax + HMAC; login dev mati di production; secret wajib di production.
- **Upload:** tipe dicek dari magic bytes (png/jpg/webp), maks 2 MB, kunci acak, penjaga path traversal; media disajikan dengan `nosniff`.
- **CSV:** sel diawali `= + - @` di-escape (anti formula injection).

## Verification

Output asli dari run terakhir (2026-12-12):

```
npm run format:check      → All matched files use Prettier code style!
npm run lint              → bersih (0 masalah)
npm run typecheck         → 0 error (web + worker)
npm test                  → 48/48 lulus (4 berkas)
npm run test:integration  → 17/17 lulus (schema rd_test)
npm run build             → ✓ Compiled successfully, tanpa peringatan
npx playwright test       → 86/86 lulus (desktop-1440 + mobile-390), 1.2m
```

Catatan cakupan:

- E2E berjalan di dev server + `prisma dev` satu koneksi → `expect.timeout` 15 dtk dan `test.slow()` untuk alur wizard panjang. Penyebabnya kecepatan lingkungan dev, bukan logika.
- Peringatan `pg` "client.query() when the client is already executing" masih muncul saat transaksi interaktif menulis relasi. Asalnya dari interpreter Prisma (`@prisma/adapter-pg`), bukan kode kita. Query daftar dipindah dari `$transaction([...])` ke `Promise.all` lewat pool, sehingga peringatan tidak lagi muncul di halaman.
- CI belum dijalankan di GitHub (repo belum di-push); konfigurasi baru diuji lokal saja.

## Visual QA (batch UI)

- 1440px: `design/screenshots/02-cms-home-1440.png`, `02-cms-skus-1440.png`, `02-cms-sku-form-1440.png`, `02-cms-sku-wizard-1440.png`, `02-store-home-1440.png`
- 390px: berkas yang sama dengan akhiran `-390`. Tanpa overflow horizontal (diuji E2E); tabel daftar bergulir horizontal di dalam kontainernya.
- Checklist anti-slop `07` §2: lulus — tanpa pill, gradien, atau emoji; Lexend; JetBrains Mono untuk kode SKU; chip facet persegi.
- axe WCAG 2.1 AA: 4 halaman CMS bersih (login, beranda modul, daftar, form).
- Reduced motion: lulus (tes store yang ada).
- Temuan diperbaiki saat QA:
  - Facet "Game" dengan puluhan opsi menjadi dinding chip → di atas 8 opsi kini dirender sebagai select.
  - Data uji E2E ("Uji Game …") bocor ke beranda dev → teardown E2E mengarsipkannya.
- Temuan minor tersisa: di wizard SKU, baris label "Game" (ada tanda wajib) turun ±5px dibanding "Grup".

## Keputusan / koreksi pemilik

- "pakai prisma dev, lanjut" → D-016 (menutup OI-11).
- "lanjutkan juga ke batch selanjutnya" → lanjut ke Batch 03 setelah batch ini ditutup.

## Keputusan dibuat

- D-015 — Markup harga per tier (basis poin + nominal), pembulatan ke atas, guard rugi
- D-016 — Postgres lokal = `prisma dev` (PGlite), satu koneksi, `migrate deploy`
- D-017 — Storage gambar: adapter disk lokal dulu, S3/MinIO saat deploy
- D-018 — Beranda `force-dynamic`, membaca DB langsung
- D-019 — Login CMS sementara via sesi dev HMAC (hanya non-production)
- D-020 — Tes integrasi di schema `rd_test` pada DB yang sama
- D-021 — Daftar CMS memakai `Promise.all` lewat pool, bukan `$transaction([...])`; facet > 8 opsi menjadi select

## Open items

- **OI-05 (aset game):** pemilik menambahkan folder `static/img/` berisi artwork game asli (judul nyata). Belum disentuh — perlu keputusan izin/brand sebelum dipakai di toko maupun seed.
- **OI-13 (baru):** buang/rapikan data uji E2E lama di DB dev (kini diarsipkan otomatis, tidak dihapus).
- Penyelarasan baris label wizard (minor, kosmetik).

## Next batch

Batch 03 — Halaman produk & checkout UI
