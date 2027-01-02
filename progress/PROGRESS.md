# Progres Proyek — Rusydani Diamond

Terakhir diperbarui: 2027-01-02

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
| 06 | Fulfillment & antrean manual | ✅ | 2026-12-19 | [06](batch_reports/06_BATCH_REPORT.md) | Unit 123/123, integrasi 42/42, E2E 183/183 (+1 dilewati by design); `SANDBOX_FAKE` (adapter nyata menunggu OI-02) |
| 07 | Saldo, poin, tier, reseller | ✅ | 2026-12-19 | [07](batch_reports/07_BATCH_REPORT.md) | Unit 127/127, integrasi 49/49, E2E 191/192 (+1 skip); aset `static/img` terpasang |
| 08 | Promo, flash sale, konten | ✅ | 2026-12-19 | [08](batch_reports/08_BATCH_REPORT.md) | Unit 130/130, integrasi 54/54, E2E 197/198 (+1 skip); promo atomik, wizard flash sale, pencarian instan, modul Konten |
| 09 | Notifikasi, lacak, ulasan | ✅ | 2026-12-20 | [09](batch_reports/09_BATCH_REPORT.md) | Unit 135/135, integrasi 57/57, E2E 201/202 (+1 skip); notifikasi 3 kanal + `/track` + ulasan/rating/schema.org + filter akun; WA tunggu OI-03 |
| 10 | Dashboard, laporan, rekonsiliasi | ✅ | 2026-12-20 | [10](batch_reports/10_BATCH_REPORT.md) | Unit 138/138, integrasi 61/61, E2E Batch 10 4/4 + axe; Dashboard 30h, 5 laporan + CSV, wizard rekonsiliasi, audit detail, blacklist/fraud, HOME-07 |
| 11 | Hardening & launch readiness | ✅ | 2026-12-20 | [11](batch_reports/11_BATCH_REPORT.md) | Unit 140/140, integrasi 61/61, E2E hardening 8/8; CSP/header, rate limit §7.8, sitemap/robots/OG/hreflang, skip link WCAG, `db:verify-backup`, load test 524/mnt, runbook (`15_LAUNCH_AND_RUNBOOK.md`) |
| 12A | Feedback klien tahap 1 | ✅ | 2026-12-20 | [12A](batch_reports/12A_BATCH_REPORT.md) | Unit 144/144, integrasi 59/61 (2 gagal sudah ada sebelumnya); biaya metode, Email wajib + WA opsional berkode negara, menu profil ringkas, setup 2FA CMS (QR/kunci langsung), toolbar daftar CMS |
| 13 | Fitur paket 360X + persiapan migrasi MapleCGG | 🟨 | – | – | Password lama (D-051, D-052), level Common/Reseller, akun internal, game login, dan batas beli (D-053..D-056) selesai; skrip migrasi lolos gladi penuh (D-050); menunggu dump terakhir dan peninjauan harga Reseller |
| 13A | Alur negatif, segel data, analitik & keamanan | 🟨 | – | – | D-075..D-077; unit 373/373, integrasi 121/121, E2E 259 lulus (+5 dilewati by design); pemantauan VPS belum ada |

## Berikutnya

**Feedback klien tahap 2** (OI-18..OI-21: daftar harga, dashboard bulanan, CMS poin/redeem promo/edit pengguna, pop up kategori, captcha auth, API reseller) — lalu **kesiapan rilis produksi**. Seluruh batch implementasi (Batch 00–11) selesai; tersisa pemenuhan open items legal & integrasi vendor produksi di [core_docs/13_DECISIONS_AND_OPEN_ITEMS.md](core_docs/13_DECISIONS_AND_OPEN_ITEMS.md) dan [core_docs/15_LAUNCH_AND_RUNBOOK.md](core_docs/15_LAUNCH_AND_RUNBOOK.md).

## Open item yang perlu keputusan pemilik

Lihat `core_docs/13_DECISIONS_AND_OPEN_ITEMS.md` — P0: OI-01 (gateway), OI-02 (supplier), OI-04 (badan usaha & PSE). P1: OI-05 (kebijakan hak cipta aset game untuk produksi), OI-14 (PIN transaksi). P1: OI-17 (kredensial Google OAuth + SMTP production). P2: OI-15 (harga coret + bantuan "?"), OI-16 (TOTP tanpa proteksi replay). OI-06..08 dapat diatur langsung dari Pengaturan CMS. OI-11 ditutup (D-016).
