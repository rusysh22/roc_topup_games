# Progres Proyek — Rusydani Diamond

Terakhir diperbarui: 2026-12-19

Legenda status: `⬜ Belum` · `🟨 Berjalan` · `🟥 Terblokir` · `✅ Selesai` · `🔁 Perlu revisi`

| # | Batch | Status | Tanggal selesai | Laporan | Catatan |
|---|---|---|---|---|---|
| — | Dokumen perencanaan | ✅ | 2026-12-11 | – | PRD, flows, design system, animasi, CMS, arsitektur, batch prompts, mockup |
| 00 | Bootstrap & guardrails | ✅ | 2026-12-11 | [00](batch_reports/00_BATCH_REPORT.md) | Gerbang hijau, E2E 24/24 |
| 01 | Design system & storefront shell | ✅ | 2026-12-11 | [01](batch_reports/01_BATCH_REPORT.md) | Unit 34/34, E2E 58/58 + axe |
| 01A | Pratinjau dashboard akun (DEMO) | ✅ | 2026-12-12 | [01A](batch_reports/01A_BATCH_REPORT.md) | Sisipan D-022, E2E akun 30/30 |
| 02 | Katalog + CMS shell | ✅ | 2026-12-12 | [02](batch_reports/02_BATCH_REPORT.md) | Unit 48/48, integrasi 17/17, E2E 86/86; DB `prisma dev` (D-016) |
| 03 | Halaman produk & checkout UI | ✅ | 2026-12-13 | [03](batch_reports/03_BATCH_REPORT.md) | Unit 100/100, integrasi 17/17, E2E 147/147; `PaymentMethod` (D-023); Bayar jujur 501 |
| 04 | Auth & akun pengguna | ✅ | 2026-12-16 | [04](batch_reports/04_BATCH_REPORT.md) | Unit 112/112, integrasi 28/28, E2E 155/155 (+1 dilewati by design); CMS 2FA wajib (D-025) |
| 05 | Order engine + payment (sandbox) | ✅ | 2026-12-19 | [05](batch_reports/05_BATCH_REPORT.md) | Unit 118/118, integrasi 35/35, E2E 169/169 (+1 dilewati by design); `SANDBOX_FAKE` (adapter nyata menunggu OI-01) |
| 06 | Fulfillment & antrean manual | ⬜ | | | Adapter nyata menunggu OI-02 |
| 07 | Saldo, poin, tier, reseller | ⬜ | | | |
| 08 | Promo, flash sale, konten | ⬜ | | | |
| 09 | Notifikasi, lacak, ulasan | ⬜ | | | WA menunggu OI-03 |
| 10 | Dashboard, laporan, rekonsiliasi | ⬜ | | | |
| 11 | Hardening & launch readiness | ⬜ | | | Menunggu OI legal |

## Berikutnya

**Batch 06 — Fulfillment & antrean manual (sandbox).** Supplier nyata menunggu OI-02 → dikerjakan dengan adapter `SANDBOX_FAKE` (`OutboxJob` `fulfill`, Kanban antrean manual, CRUD Supplier CMS, aksi pengiriman/refund CMS Pesanan). Dikerjakan sesuai [core_docs/12_BATCH_PROMPTS.md](core_docs/12_BATCH_PROMPTS.md).

## Open item yang perlu keputusan pemilik

Lihat `core_docs/13_DECISIONS_AND_OPEN_ITEMS.md` — P0: OI-01 (gateway), OI-02 (supplier), OI-04 (badan usaha & PSE). P1: OI-05 (izin aset game — artwork di `static/img/` belum dipakai), OI-14 (PIN transaksi). P1 baru: OI-17 (kredensial Google OAuth + SMTP production). P2: OI-15 (harga coret + bantuan "?"), OI-16 (TOTP tanpa proteksi replay). OI-11 ditutup (D-016).
