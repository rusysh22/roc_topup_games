# Rusydani Diamond

Platform top up game & produk digital — storefront dark-mode bilingual (ID/EN) + CMS back office.

**Status:** Batch 00–01 selesai (bootstrap, design system & beranda). Berikutnya Batch 02 — lihat [progress/PROGRESS.md](progress/PROGRESS.md).

- Gambaran & cara kerja vibe coding: [core_docs/00_VIBE_CODING_GUIDE.md](core_docs/00_VIBE_CODING_GUIDE.md)
- Kebutuhan produk: [core_docs/02_PRD.md](core_docs/02_PRD.md)
- Alur pengguna: [core_docs/06_USER_FLOWS.md](core_docs/06_USER_FLOWS.md)
- Tampilan: [core_docs/07_DESIGN_SYSTEM.md](core_docs/07_DESIGN_SYSTEM.md), [core_docs/08_ANIMATION_SPEC.md](core_docs/08_ANIMATION_SPEC.md), pratinjau [design/mockup.html](design/mockup.html)
- CMS: [core_docs/09_CMS_SPEC.md](core_docs/09_CMS_SPEC.md)
- Progres: [progress/PROGRESS.md](progress/PROGRESS.md)

## Menjalankan

Butuh Node.js ≥ 24.

```powershell
npm install
npm run db:generate      # generate Prisma client (wajib setelah clone)
npm run dev              # http://localhost:3000 → dialihkan ke /id atau /en
```

Salin `.env.example` ke `.env` bila perlu mengubah nilai. Database belum dipakai sampai Batch 02; layanan lokal (Postgres, MinIO, Mailpit) tersedia lewat `docker compose up -d`.

| Perintah | Fungsi |
|---|---|
| `npm run format:check` / `npm run format` | cek / rapikan format |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript web + worker |
| `npm test` | unit test (Vitest), termasuk guard desain & sinkron kamus |
| `npm run build` | build produksi |
| `npm run test:e2e` | E2E Playwright (pertama kali: `npx playwright install chromium`) |

CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan semua perintah di atas.

Katalog komponen & semua state-nya: http://localhost:3000/id/dev/ui (hanya mode dev).

Pratinjau dashboard akun (data DEMO, D-015): http://localhost:3000/id/account. Untuk build production demo/staging: `RD_ACCOUNT_PREVIEW=1 npm run build` (tanpa flag → 404). Screenshot: `design/screenshots/account-preview/`.

## Catatan agent

Pengembangan dikerjakan per batch oleh Claude (D-010), mengikuti [CLAUDE.md](CLAUDE.md). Launcher DeepSeek lama (`scripts/claude-deepseek.ps1`) masih ada tapi tidak dipakai.
