# Batch 01 — Design system & storefront shell

| | |
|---|---|
| Tanggal | 2026-12-11 |
| Status | ✅ Selesai |
| Branch / commit | `master`, belum di-commit |

## Tujuan

Implementasi `07_DESIGN_SYSTEM.md` + `08_ANIMATION_SPEC.md`: token, font self-host, komponen UI dengan state lengkap, store shell, beranda dari fixture yang mirip mockup, dan halaman `/dev/ui`. Dikerjakan Claude Opus 5.5 (D-010).

## Implemented

- [x] `globals.css` berisi salinan literal `design/tokens.css` + `@theme inline` (palet default Tailwind dihapus); `motion.css` berisi token gerak + keyframes 08
- [x] Lexend variable + JetBrains Mono self-host (`@fontsource`). Tidak ada request font ke domain luar (diuji E2E)
- [x] Verifikasi `tnum`: **Lexend tidak punya `tnum`** → sel digit 0,62em (D-013)
- [x] Utilitas `.cf`/`.in`, `.chamfer-btn`, `.chamfer-cover`, `.num`, `.digit-cell`, `.grid-texture`, `.skeleton`
- [x] Komponen: Button (primary/secondary/danger/ghost + danger-solid; disabled, loading C17, ready C12), TextField (hint, error C5, checking C3, disabled, suffix), SegmentedTabs (keyboard ←/→/Home/End, H8), Tag, Dialog (native, Esc/overlay, fokus kembali), Toast (G6, jeda saat hover), Skeleton (G7), EmptyState, RollingNumber (C8), CountUp (H9), Countdown (H3, peach < 5 menit), CodeBadge (P3)
- [x] Store shell: Header G1, Footer, pemilih bahasa gaya mockup (mempertahankan rute & query), transisi halaman G2
- [x] Beranda dari fixture: banner H1/H2 + lanjutkan top up, flash sale H3/H4, terlaris, tab kategori H8 + GameCard H5–H7, "Tampilkan lebih banyak", angka kepercayaan H9
- [x] `/dev/ui` (404 di production, terverifikasi)
- [x] Playwright 1440 & 390 tanpa overflow, reduced motion, axe

## Files changed

- `apps/web/src/styles/{globals,motion}.css`: token, utilitas, keyframes
- `apps/web/src/components/ui/*`: 12 komponen (termasuk `count-up.tsx`)
- `apps/web/src/components/layout/{container,site-header,site-footer,language-switcher}.tsx`. `placeholder-shell.tsx` dihapus
- `apps/web/src/components/store/{hero-banner,home-sections,category-catalog,game-card}.tsx`
- `apps/web/src/components/dev/ui-showcase.tsx`, `app/[locale]/(store)/dev/ui/page.tsx`
- `apps/web/src/app/[locale]/(store)/{layout,template,page}.tsx`. `app/[locale]/page.tsx` dipindah ke grup `(store)`
- `apps/web/src/app/[locale]/layout.tsx`: font, ToastProvider, viewport
- `apps/web/src/lib/{format,routes,hooks,cx}.ts`
- `apps/web/src/fixtures/home.ts`
- `apps/web/src/i18n/messages/{id,en}.ts`: kunci header/footer/home/category/toast/countdown
- `tests/unit/format.test.ts` (baru), `tests/unit/i18n.test.ts`, `tests/e2e/store.spec.ts` (baru), `tests/e2e/smoke.spec.ts`
- `core_docs/07_DESIGN_SYSTEM.md` (D-013, D-014), `13`, `03_MEMORY.md`, `README.md`, `progress/*`
- `design/screenshots/{00-mockup-home,01-home}-{1440,390}.png`

## Migrations

Tidak ada.

## Env baru

Tidak ada.

## Security

- Uang tampil sebagai `bigint` lewat `formatMoney` (tanpa float/Intl). Ada tes untuk nominal di atas `Number.MAX_SAFE_INTEGER`.
- Belum ada status order, webhook, atau auth.
- `/dev/ui` diblokir di production (`notFound()`) dan `robots: noindex`.

## Verification

Output asli, 2026-12-11:

```
npm run format:check   → All matched files use Prettier code style!
npm run lint           → exit 0
npm run typecheck      → next typegen ✓ + tsc web & worker, exit 0
npm test               → 3 file, 34/34 lulus (format uang, i18n, guard desain)
npm run build          → sukses; /id /en SSG, /id/dev/ui & /en/dev/ui SSG (404 di prod)
npx playwright test    → 58/58 lulus (smoke 12 + store 17, × desktop-1440 & mobile-390)
production server      → /id 200, /en 200, /id/dev/ui 404, /api/health 200
```

Tes E2E Batch 01 mencakup: urutan section, format harga id/en, countdown berjalan, tab (klik & keyboard), tampilkan lebih banyak, indikator banner, header G1, font self-host tanpa domain luar, overflow, reduced motion (tak ada animasi > 150ms), axe WCAG 2.1 AA di `/id`, `/en`, `/id/dev/ui`, dialog (Esc + fokus kembali), toast, RollingNumber.

## Visual QA (batch UI)

- **1440px** (`design/screenshots/01-home-1440.png` vs `00-mockup-home-1440.png`): tata letak, ukuran, warna, chamfer, dan pola sampul cocok dengan mockup. Penambahan yang disengaja:
  - publisher di bawah nama game (07 §7)
  - persen diskon peach di flash sale (07 ItemCard)
  - catatan pajak di footer
- **390px**: tanpa overflow. Tag "Flash sale" dan harga coret tidak lagi terpotong ke baris baru seperti di mockup.
- **Checklist anti-slop 07 §2:** lulus. Tidak ada pill, gradien dekoratif, blur, shadow besar, atau emoji (guard + review). Bintang rating memakai ikon lucide berwarna fog, bukan volt.
- **Reduced motion:** lulus (E2E). Toast memakai timer, jadi tetap terbaca 4 dtk walau animasi dimatikan.

## Temuan saat batch

| Temuan | Perbaikan |
|---|---|
| Lexend tanpa `tnum` | `.digit-cell` di angka yang berubah (D-013) |
| axe: harga coret ash 3,3:1 | → fog 7,6:1, 07 diperbarui (D-014) |
| axe: tombol "ID" bernama "Indonesia" (WCAG 2.5.3) | nama aksesibel "ID — Indonesia" |
| Toast hilang instan saat reduced motion (dismiss via `animationend`) | dismiss memakai timer + jeda hover |
| Teks fixture hanya Indonesia ("Pulsa & data", "Koin") | publisher dibuat opsional; konten wajib bilingual |
| Ikon bintang volt melanggar "satu aksi, satu warna" | → fog |

## Keputusan dibuat

- D-013: sel digit lebar tetap (Lexend tanpa `tnum`)
- D-014: harga coret `--fog`

## Open items

- **OI-11 (P1, memblokir Batch 02):** Postgres lokal: Docker Desktop, PostgreSQL 17 native, atau `prisma dev`.
- **OI-12 (P2, baru):** `output: "standalone"` vs `npm run start`. Diputuskan bersama hosting di Batch 11.
- Pencarian header masih form biasa ke `/search` (rute belum ada). Dropdown H10 menyusul bersama katalog.
- Sampul game masih placeholder pola (OI-05).

## Next batch

Batch 02 — Katalog + CMS shell
