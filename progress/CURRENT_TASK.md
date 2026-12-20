# Tugas Saat Ini — Batch 11: Hardening & launch readiness

Status: **SELESAI** (`core_docs/12_BATCH_PROMPTS.md` Batch 11 — ditutup di `progress/batch_reports/11_BATCH_REPORT.md`; seluruh Batch 00–11 MVP selesai)

- [x] 1. Audit keamanan (CSP ketat, security headers, rate limit publik PRD §7.8, audit IDOR & webhook)
- [x] 2. SEO (`/sitemap.xml`, `/robots.txt`, pengecualian di `proxy.ts`, OpenGraph, `canonical` & `hreflang`)
- [x] 3. Aksesibilitas WCAG 2.2 AA (`skip-to-content` link, `axe` bersih di rute utama) & audit performa aset/chunk
- [x] 4. Uji beban (`npm run test:load` ≥ 50 order/mnt + burst idempotensi) & verifikasi backup/restore (`npm run db:verify-backup`)
- [x] 5. Runbook insiden operasional, checklist rilis & open items legal (`core_docs/15_LAUNCH_AND_RUNBOOK.md`), serta `/close-batch` Batch 11
