# Changelog

Format: `## YYYY-MM-DD — Batch NN / jenis` lalu poin singkat. Terbaru di atas.

## 2026-12-12 — Batch 01A / pratinjau dashboard akun (DEMO)

- `/account` + orders, balance, points, game-ids, settings dari `fixtures/account.ts` berlabel DEMO (D-015); production 404 kecuali build dengan `RD_ACCOUNT_PREVIEW=1`.
- Keamanan: dialog 2FA TOTP (QR contoh + kunci + kode 6 digit), PIN transaksi (tolak PIN lemah & konfirmasi beda, `lib/pin.ts`), sesi aktif, hapus akun.
- Hapus ID tersimpan dengan animasi A3 + toast "Urungkan" (Toast kini mendukung aksi). Tanggal WIB `formatDateWib`/`formatDateTimeShortWib`.
- Tes: unit 56/56, E2E akun 30/30 (1440 + 390, axe, reduced motion). Screenshot di `design/screenshots/account-preview/`.

## 2026-12-11 — Batch 01 / design system & storefront shell

- Token literal dari `design/tokens.css` → `globals.css` + `@theme inline`; keyframes 08 di `motion.css`; Lexend variable + JetBrains Mono self-host.
- Komponen UI: Button (4 varian + danger-solid, loading C17, ready C12), TextField (checking C3, error C5), SegmentedTabs (keyboard, H8), Tag, Dialog (native, C16), Toast (G6), Skeleton (G7), EmptyState, RollingNumber (C8), CountUp (H9), Countdown (H3), CodeBadge (P3).
- Store shell: header sticky (G1), footer, pemilih bahasa gaya mockup, transisi halaman (G2). Beranda dari fixture: banner carousel (H1/H2), lanjutkan top up, flash sale (H3/H4), terlaris, kategori + GameCard (H5–H8), angka kepercayaan (H9). `/dev/ui` non-production.
- Verifikasi: Lexend tanpa `tnum` → sel digit tetap (D-013). axe: harga coret ash → fog (D-014), nama tombol bahasa diawali teks terlihat (WCAG 2.5.3).
- Tes: unit 34/34 (format uang, i18n, guard), E2E 58/58 (beranda, tab, reduced motion, axe ×3 halaman, /dev/ui).

## 2026-12-11 — Batch 00 / bootstrap

- Monorepo npm (`apps/web` Next 16.5 + Tailwind 4, `apps/worker` stub), TS strict, ESLint 10 + Prettier, Prisma 7 (tanpa model), Vitest, Playwright, `compose.yaml` (loopback), `.env.example`, CI GitHub Actions.
- i18n `/id` `/en` dengan kamus bertipe; `/` → cookie `rd_locale` → Accept-Language → `id`; pemilih bahasa mempertahankan path & query.
- Perbaikan: `<html lang>` tidak ikut berganti saat pindah bahasa → root layout dipindah ke `app/[locale]/` (D-011), 404 global + 404 per bahasa, metadata per bahasa.
- Tes: unit 25/25, E2E 24/24 (desktop 1440 + mobile 390).

## 2026-12-11 — Setup DeepSeek

- Launcher `scripts/claude-deepseek.ps1` (Aria Router), model dikunci, auto-compact 160k, hook pengaman di `.claude/hooks/`, `design/tokens.css`, `core_docs/14_DEEPSEEK_PLAYBOOK.md`, `progress/CURRENT_TASK.template.md`.

## 2026-12-11 — Perencanaan

- Dokumen awal dibuat: `CLAUDE.md`, `core_docs/00–13`, `progress/`, `design/mockup.html`, `.claude/commands/`.
- Keputusan D-001 s.d. D-009 dicatat (termasuk font Lexend, palet, gaya CMS roc_tax).
