# Rusydani Diamond

Platform top up game & produk digital — storefront dark-mode bilingual (ID/EN) + CMS back office.

**Status:** Batch 00–02 selesai (bootstrap, design system, katalog + CMS). Berikutnya Batch 03 — lihat [progress/PROGRESS.md](progress/PROGRESS.md).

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
npx prisma dev --name rd # Postgres lokal (biarkan jalan di terminal lain); salin URL TCP-nya ke DATABASE_URL di .env
npm run db:deploy        # terapkan migrasi
npm run db:seed:dev      # data DEMO (game generik, pengguna CMS demo)
npm run dev              # http://localhost:3000 → dialihkan ke /id atau /en
```

Salin `.env.example` ke `.env` dulu. Untuk `prisma dev` wajib `DATABASE_POOL_MAX=1` (D-016). Alternatif: Postgres lewat `docker compose up -d` (`compose.yaml`, termasuk MinIO & Mailpit).

CMS: http://localhost:3000/id/cms → login dev memilih pengguna demo (Owner/Ops/CS/Finance/Konten). Login dev hanya aktif di luar production; auth penuh menyusul Batch 04.

| Perintah | Fungsi |
|---|---|
| `npm run format:check` / `npm run format` | cek / rapikan format |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript web + worker |
| `npm test` | unit test (Vitest), termasuk guard desain & sinkron kamus |
| `npm run test:integration` | tes integrasi layanan server terhadap Postgres (schema `rd_test`) |
| `npm run build` | build produksi |
| `npm run test:e2e` | E2E Playwright (butuh DB ter-migrasi + seed; pertama kali: `npx playwright install chromium`). Default 4 worker karena DB lokal satu sesi; ubah dengan `PW_WORKERS=n` |
| `npm run db:deploy` / `npm run db:seed:dev` | terapkan migrasi / isi data DEMO |

CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan semua perintah di atas.

Katalog komponen & semua state-nya: http://localhost:3000/id/dev/ui (hanya mode dev).

Pratinjau dashboard akun (data DEMO, D-022): http://localhost:3000/id/account. Untuk build production demo/staging: `RD_ACCOUNT_PREVIEW=1 npm run build` (tanpa flag → 404). Screenshot: `design/screenshots/account-preview/`.

## Catatan agent

Pengembangan dikerjakan per batch oleh Claude (D-010), mengikuti [CLAUDE.md](CLAUDE.md). Launcher DeepSeek lama (`scripts/claude-deepseek.ps1`) masih ada tapi tidak dipakai.
