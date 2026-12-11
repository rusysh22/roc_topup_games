# Batch 00 — Bootstrap & guardrails

| | |
|---|---|
| Tanggal | 2026-12-11 |
| Status | ✅ Selesai |
| Branch / commit | `master` (repo `roc_topup_games`), belum di-commit |

## Tujuan

Bootstrap monorepo Rusydani Diamond dengan tooling, i18n `/id` `/en`, halaman placeholder, health check, error boundary, guard desain, dan CI.

Sub-tugas 1–5 dikerjakan awal oleh DeepSeek (via Aria Router). Kemudian pemilik memindahkan pengerjaan ke Claude Opus 5.5 (D-010), yang meninjau ulang seluruh kode, memperbaiki bug, dan menyelesaikan sub-tugas 6.

## Implemented

- [x] npm workspace `apps/web` + `apps/worker`, TypeScript strict, ESLint 10 + Prettier, Zod
- [x] Prisma 7 + Postgres (generator + `prisma.config.ts`; model bisnis menyusul Batch 02)
- [x] Vitest + Playwright (desktop 1440, mobile 390)
- [x] `compose.yaml` postgres/minio/mailpit, semua port `127.0.0.1`
- [x] `.env.example` tanpa rahasia nyata
- [x] i18n `/id` & `/en`, kamus bertipe (`en satisfies Messages`); `/` → cookie `rd_locale` → `Accept-Language` → `id`
- [x] Pemilih bahasa mempertahankan path & query; `<html lang>` ikut berganti
- [x] Placeholder: latar `--void`, logo teks, tanpa desain final
- [x] `GET /api/health` → `{ "status": "ok" }`, `no-store`, tanpa info infra
- [x] Error boundary: `global-error.tsx`, `[locale]/error.tsx`, `global-not-found.tsx`, `[locale]/not-found.tsx`
- [x] `tests/unit/design-guard.test.ts`: tolak `rounded-full` (kecuali avatar/radio), gradien, `backdrop-blur`, shadow besar, hex di UI, font non-Lexend
- [x] `tests/unit/i18n.test.ts`: tolak kunci `id`/`en` tidak sinkron
- [x] CI `.github/workflows/ci.yml`

## Temuan review & perbaikan (Opus)

| Temuan | Dampak | Perbaikan |
|---|---|---|
| `<html lang>` tetap `id` setelah pindah ke EN (E2E gagal) | Pembaca layar & SEO salah bahasa | Root layout dipindah ke `app/[locale]/layout.tsx` (D-011). Pindah bahasa jadi muat ulang penuh |
| Teks error boundary memakai pesan "halaman tidak ditemukan" | Pesan menyesatkan | Kunci baru `common.errorMessage` |
| 404 root selalu bahasa Indonesia | `/en/...` tampil ID | `[locale]/not-found.tsx` via `next/root-params` + `global-not-found.tsx` dua bahasa |
| Metadata judul tidak per bahasa | SEO EN lemah | `generateMetadata` dari kamus `meta.*` |
| `useSearchParams` di pemilih bahasa | Build gagal setelah halaman jadi SSG | Query dibaca dari `window.location.search` saat klik |
| Worker `dev` memakai `tsx` yang tidak terpasang | `npm run dev -w @rd/worker` gagal | `node --watch src/index.ts` (Node 24 strip types) |
| `proxy.ts` menyuntik header `x-rd-locale` | Kode mati setelah D-011 | Dihapus |

## Files changed

- `package.json`, `package-lock.json`, `tsconfig.base.json`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `.editorconfig`, `.gitignore`, `.env.example`, `compose.yaml`: tooling root
- `apps/web/**`: Next app: `src/app/[locale]/{layout,page,error,not-found}.tsx`, `src/app/{global-error,global-not-found}.tsx`, `src/app/api/health/route.ts`, `src/proxy.ts`, `src/i18n/**`, `src/components/layout/{placeholder-shell,language-switcher}.tsx`, `src/styles/globals.css`, `next.config.ts`
- `apps/worker/**`: stub entry
- `prisma/schema.prisma`, `prisma.config.ts`, `prisma/migrations/.gitkeep`
- `vitest.config.ts`, `playwright.config.ts`, `tests/unit/{design-guard,i18n}.test.ts`, `tests/e2e/smoke.spec.ts`
- `.github/workflows/ci.yml`
- Dokumen: `README.md`, `03_MEMORY.md`, `13_DECISIONS_AND_OPEN_ITEMS.md`, `PROGRESS.md`, `CHANGELOG.md`, `CURRENT_TASK.md`

## Migrations

Tidak ada. Skema belum berisi model.

## Env baru

Semua di `.env.example`: `APP_URL`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `STORAGE_*`, `SMTP_*`, `MAIL_FROM`, `TURNSTILE_*`. Variabel gateway, supplier, dan WA masih dikomentari sampai OI-01/02/03 diputuskan.

## Security

- `key-deepsek`, `.env*`, client Prisma hasil generate, dan hasil tes diverifikasi ter-ignore (`git check-ignore`, `git add -n`).
- `/api/health` hanya mengembalikan status. E2E memeriksa tidak ada kata `database/url/secret/password/token/postgres/version`.
- `compose.yaml` hanya bind loopback.
- Belum ada uang, status order, webhook, atau auth di batch ini.

## Verification

Output asli, 2026-12-11, setelah semua perbaikan:

```
npm run format:check   → All matched files use Prettier code style!
npm run lint           → exit 0, tanpa temuan
npm run typecheck      → next typegen ✓ + tsc web & worker, exit 0
npm test               → 2 file, 25/25 lulus
npm run build          → sukses; /id & /en SSG, /api/health dinamis, proxy aktif
npx playwright test    → 24/24 lulus (12 tes × desktop-1440 + mobile-390)
```

Tidak diuji: `prisma migrate` dan `compose.yaml` karena Docker dan Postgres tidak terpasang di mesin ini (OI-11). CI belum pernah jalan karena belum ada remote GitHub.

## Visual QA (batch UI)

Placeholder saja. E2E memastikan latar `rgb(10, 11, 10)` (`--void`) dan tanpa overflow horizontal di 390px. QA visual penuh dimulai Batch 01.

## Keputusan dibuat

- D-010: lanjut dengan Claude Opus 5.5, per batch (pemilik)
- D-011: root layout di `app/[locale]/`
- D-012: versi stack

## Open items

- **OI-11 (baru, P1):** Postgres lokal untuk Batch 02: Docker Desktop, PostgreSQL 17 native, atau `prisma dev`.
- Remote GitHub belum ada, jadi CI belum aktif.

## Next batch

Batch 01 — Design system & storefront shell
