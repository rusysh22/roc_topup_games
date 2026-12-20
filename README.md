# Rusydani Diamond

Platform top up game & produk digital — storefront dark-mode bilingual (ID/EN) + CMS back office.

**Status:** Seluruh **Batch 00–11** selesai (storefront & checkout, auth & 2FA, order engine & fulfillment sandbox, saldo/poin/reseller, promo/flash sale/konten, notifikasi/lacak/ulasan, dashboard/laporan CSV/rekonsiliasi/antifraud, serta hardening keamanan, SEO, WCAG 2.2 AA, backup/restore, load test & runbook rilis). Rangkuman kesiapan rilis dan open items legal ada di [core_docs/15_LAUNCH_AND_RUNBOOK.md](core_docs/15_LAUNCH_AND_RUNBOOK.md) & [progress/PROGRESS.md](progress/PROGRESS.md).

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

CMS: http://localhost:3000/id/cms → masuk dengan akun CMS yang diundang + 2FA TOTP (akun demo seed: `owner@demo.local` / `Rahasia-Dev-123`; kode/URI TOTP tercetak saat `npm run db:seed:dev`).

| Perintah | Fungsi |
|---|---|
| `npm run dev -w @rd/worker` | jalankan worker `pg-boss` (`expire-order`, `reconcile-payment`, `dispatch-outbox`, `sync-prices`, `expire-points`, `payment-reminder`) |
| `npm run format:check` / `npm run format` | cek / rapikan format |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript web + worker |
| `npm test` | unit test (Vitest), termasuk guard desain & sinkron kamus |
| `npm run test:integration` | tes integrasi layanan server terhadap Postgres (schema `rd_test`) |
| `npm run build` | build produksi |
| `npm run test:e2e` | E2E Playwright (butuh DB ter-migrasi + seed; pertama kali: `npx playwright install chromium`). Default 4 worker karena DB lokal satu sesi; ubah dengan `PW_WORKERS=n` |
| `npm run db:deploy` / `npm run db:seed:dev` | terapkan migrasi / isi data DEMO |
| `npm run db:verify-backup` / `npm run test:load` | verifikasi snapshot/restore DB & uji beban `>= 50 order/menit` ke server lokal |

CI GitHub Actions (`.github/workflows/ci.yml`) menjalankan semua perintah di atas.

Katalog komponen & semua state-nya: http://localhost:3000/id/dev/ui (hanya mode dev). Outbox email dev: http://localhost:3000/id/dev/mail.

Akun pelanggan (auth asli & 2FA): http://localhost:3000/id/account.

## Catatan agent

Pengembangan dikerjakan per batch oleh Claude (D-010), mengikuti [CLAUDE.md](CLAUDE.md). Launcher DeepSeek lama (`scripts/claude-deepseek.ps1`) masih ada tapi tidak dipakai.
