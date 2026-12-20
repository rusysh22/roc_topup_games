# Batch 11 — Hardening & launch readiness

| | |
|---|---|
| Tanggal | 2026-12-20 |
| Status | ✅ Selesai |
| Branch / commit | `master` |

## Tujuan

Melakukan audit serta penguatan keamanan (CSP ketat, security headers, rate limit publik PRD §7.8, audit IDOR & webhook), kelengkapan SEO (`/sitemap.xml`, `/robots.txt`, OpenGraph, Twitter Card, `canonical` & `hreflang` ID/EN/`x-default`), aksesibilitas WCAG 2.2 AA (`skip-to-content` keyboard link & `axe-core`), verifikasi backup/restore database terisolasi (`db:verify-backup`), uji beban transaksi (`>= 50 order/menit` tanpa duplikasi via `test:load`), serta penyusunan runbook insiden operasional, checklist rilis produksi, dan rangkuman open items legal/vendor pemilik (`core_docs/15_LAUNCH_AND_RUNBOOK.md`).

## Implemented

- [x] **Keamanan & Header HTTP** ([next.config.ts](apps/web/next.config.ts), [auth.ts](apps/web/src/server/auth.ts)):
  - `headers()` mengirim `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'self'`, dukungan kondisional `challenges.cloudflare.com` saat `TURNSTILE_SITE_KEY` diset), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, dan HSTS saat `APP_URL`/`BETTER_AUTH_URL` berawalan `https://`.
- [x] **Rate Limit Publik & Audit IDOR** ([rate-limit.ts](apps/web/src/server/orders/rate-limit.ts), [api/orders/route.ts](apps/web/src/app/api/orders/route.ts), [api/search/route.ts](apps/web/src/app/api/search/route.ts), [api/orders/[invoice]/review/route.ts](apps/web/src/app/api/orders/[invoice]/review/route.ts)):
  - `checkOrderRateLimits()` menegakkan batas PRD §7.8 (`10/10 mnt` per IP & per WhatsApp, configurable via env `ORDER_RATE_LIMIT_*`).
  - Menambah rate limit `60/mnt` pada `GET /api/search` dan `20/jam` pada `POST /api/orders/[invoice]/review`.
  - Memverifikasi proteksi IDOR & autentikasi pada `/api/orders/[invoice]`, `/api/account/game-ids`, `/api/cms/export/*`, `/api/internal/jobs` (`x-worker-secret`), serta signature HMAC + idempotensi webhook gateway/supplier.
- [x] **SEO & Metadata Bilingual** ([seo.ts](apps/web/src/lib/seo.ts), [sitemap.ts](apps/web/src/app/sitemap.ts), [robots.ts](apps/web/src/app/robots.ts), [proxy.ts](apps/web/src/proxy.ts), `[locale]/layout.tsx`, `topup/[slug]`, `games`, `promo`, `track`, `page/[slug]`):
  - `sitemap.xml` dinamis berisi rute utama `/id`/`/en`, game `ACTIVE`, dan halaman statis `ACTIVE` beserta `alternates.languages`; `robots.txt` mengecualikan `/cms/`, `/account/`, `/auth/`, `/dev/`, dan `/api/`.
  - `proxy.ts` mengecualikan `/sitemap.xml` & `/robots.txt` dari redirect locale.
  - `metadataBase`, `canonical`, `hreflang` (`id`, `en`, `x-default`), OpenGraph, & Twitter metadata terpasang.
- [x] **Aksesibilitas WCAG 2.2 AA** ([`(store)/layout.tsx`](apps/web/src/app/[locale]/(store)/layout.tsx), [id.ts](apps/web/src/i18n/messages/id.ts), [en.ts](apps/web/src/i18n/messages/en.ts)):
  - Skip link *"Lewati ke konten utama"* / *"Skip to main content"* menuju `#main-content`, focus ring global `2px solid --volt`, `0` pelanggaran `axe` & `0` horizontal overflow pada rute storefront inti.
- [x] **Backup/Restore, Uji Beban, Runbook & Checklist Rilis** ([db-backup-restore.mjs](scripts/db-backup-restore.mjs), [load-test-orders.mjs](scripts/load-test-orders.mjs), [15_LAUNCH_AND_RUNBOOK.md](core_docs/15_LAUNCH_AND_RUNBOOK.md), [package.json](package.json)):
  - `npm run db:verify-backup` memverifikasi snapshot JSON + checksum SHA-256 + restore terisolasi (`rd_restore_verify`) mencocokkan seluruh 594 baris `Order`.
  - `npm run test:load` memverifikasi **60 order paralel (`concurrency=5`) + 5 burst duplikat `idempotencyKey`** dengan **0 error, 0 duplikasi invoice, kecepatan efektif 524 order/menit** (`p50 585 ms`, `p95 687 ms`).
  - Runbook insiden operasional, prosedur backup/restore Postgres 17, checklist rilis produksi, serta daftar open items legal/vendor (`OI-01..05, OI-09, OI-12..17`) terdokumentasi di `core_docs/15_LAUNCH_AND_RUNBOOK.md`.

## Files changed

- `apps/web/next.config.ts`, `apps/web/src/proxy.ts`, `apps/web/src/lib/seo.ts`, `apps/web/src/server/orders/rate-limit.ts`
- `apps/web/src/app/{sitemap,robots}.ts`, `apps/web/src/app/api/{orders/route,search/route,orders/[invoice]/review/route}.ts`
- `apps/web/src/app/[locale]/{layout,(store)/layout,(store)/games/page,(store)/promo/page,(store)/track/page,(store)/topup/[slug]/page,(store)/page/[slug]/page}.tsx`
- `apps/web/src/i18n/messages/{id,en}.ts`, `package.json`, `.gitignore`
- `scripts/{db-backup-restore,load-test-orders}.mjs`, `tests/unit/batch11.test.ts`, `tests/e2e/hardening.spec.ts`
- `core_docs/{03_MEMORY,13_DECISIONS_AND_OPEN_ITEMS,15_LAUNCH_AND_RUNBOOK}.md`, `progress/{PROGRESS,CURRENT_TASK,CHANGELOG}.md`, `README.md`

## Open items pemilik / legal yang tersisa

- **P0**: `OI-01` (payment gateway produksi), `OI-02` (supplier H2H produksi), `OI-04` (badan usaha, NPWP, alamat footer/invoice, pendaftaran PSE Komdigi).
- **P1**: `OI-03` (penyedia WhatsApp API), `OI-05` (izin aset/artwork game untuk produksi), `OI-14` (PIN transaksi bila diaktifkan), `OI-17` (kredensial Google OAuth & SMTP produksi).
- **P2**: `OI-09` (domain & hosting), `OI-12` (deploy standalone + salin aset statis), `OI-15` (compare-at price manual & tooltip field), `OI-16` (replay store TOTP opsional).

## Verification

| Check | Hasil | Scope & catatan |
|---|---|---|
| `npm run format:check` | ✅ Lolos | Setelah normalisasi akhir Prettier |
| `npm run lint` | ✅ Lolos | Zero error/warning |
| `npm run typecheck` | ✅ Lolos | `@rd/web` & `@rd/worker` |
| `npm test` | ✅ 140/140 | 15 file unit test Vitest (`batch11.test.ts`, `i18n`, `design-guard`, dll.) |
| `npm run test:integration` | ✅ 61/61 | 8 suite lengkap terhadap Postgres `rd_test` |
| `npm run db:verify-backup` | ✅ Lolos | SHA-256 terverifikasi, 594 order pulih konsisten di `rd_restore_verify` |
| `npm run build` | ✅ Lolos | 159 route Next 16 (termasuk `/sitemap.xml` & `/robots.txt`), `next-env.d.ts` dikembalikan |
| `npx playwright test tests/e2e/hardening.spec.ts` | ✅ 8/8 Lolos | Desktop `1440×900` & Mobile `390×844` — CSP/headers, SEO, IDOR/401, Skip link, Axe |
| `npm run test:load` | ✅ Lolos | 60 order + 5 burst duplikat (`[201,200,200,200,200]`), **524 order/mnt**, 0 error, 0 duplikasi |
| HTTP `/api/health`, `/id`, `/en`, `/sitemap.xml`, `/robots.txt` | ✅ 200 OK | Dev server berjalan di `http://localhost:3000` |
