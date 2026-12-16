# Progres Proyek — Rusydani Diamond

Terakhir diperbarui: 2026-12-13

Legenda status: `⬜ Belum` · `🟨 Berjalan` · `🟥 Terblokir` · `✅ Selesai` · `🔁 Perlu revisi`

| # | Batch | Status | Tanggal selesai | Laporan | Catatan |
|---|---|---|---|---|---|
| — | Dokumen perencanaan | ✅ | 2026-12-11 | – | PRD, flows, design system, animasi, CMS, arsitektur, batch prompts, mockup |
| 00 | Bootstrap & guardrails | ✅ | 2026-12-11 | [00](batch_reports/00_BATCH_REPORT.md) | Gerbang hijau, E2E 24/24 |
| 01 | Design system & storefront shell | ✅ | 2026-12-11 | [01](batch_reports/01_BATCH_REPORT.md) | Unit 34/34, E2E 58/58 + axe |
| 01A | Pratinjau dashboard akun (DEMO) | ✅ | 2026-12-12 | [01A](batch_reports/01A_BATCH_REPORT.md) | Sisipan D-022, E2E akun 30/30 |
| 02 | Katalog + CMS shell | ✅ | 2026-12-12 | [02](batch_reports/02_BATCH_REPORT.md) | Unit 48/48, integrasi 17/17, E2E 86/86; DB `prisma dev` (D-016) |
| 03 | Halaman produk & checkout UI | ✅ | 2026-12-13 | [03](batch_reports/03_BATCH_REPORT.md) | Unit 100/100, integrasi 17/17, E2E 147/147; `PaymentMethod` (D-023); Bayar jujur 501 |
| 04 | Auth & akun pengguna | ⬜ | | | |
| 05 | Order engine + payment (sandbox) | ⬜ | | | Adapter nyata menunggu OI-01 |
| 06 | Fulfillment & antrean manual | ⬜ | | | Adapter nyata menunggu OI-02 |
| 07 | Saldo, poin, tier, reseller | ⬜ | | | |
| 08 | Promo, flash sale, konten | ⬜ | | | |
| 09 | Notifikasi, lacak, ulasan | ⬜ | | | WA menunggu OI-03 |
| 10 | Dashboard, laporan, rekonsiliasi | ⬜ | | | |
| 11 | Hardening & launch readiness | ⬜ | | | Menunggu OI legal |

## Berikutnya

**Batch 04 — Auth & akun pengguna.** Tidak ada blocker. Dikerjakan Claude Opus 5.5 (D-010). Pratinjau akun DEMO (Batch 01A) diganti sumber datanya ke sesi; PIN transaksi menunggu OI-14.

## Open item yang perlu keputusan pemilik

Lihat `core_docs/13_DECISIONS_AND_OPEN_ITEMS.md` — P0: OI-01 (gateway), OI-02 (supplier), OI-04 (badan usaha & PSE). P1: OI-05 (izin aset game — artwork di `static/img/` belum dipakai), OI-14 (PIN transaksi). P2 baru: OI-15 (harga coret + bantuan "?"). OI-11 ditutup (D-016).
