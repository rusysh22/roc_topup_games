# 12 — Batch Prompts (urutan vibe coding)

**Cara pakai:** buka sesi baru, biarkan agent membaca `CLAUDE.md` (otomatis), lalu jalankan `/start-batch NN` atau tempel prompt batch di bawah. Satu batch per sesi. Agent berhenti setelah batch, menulis laporan, dan memperbarui memori. Kamu meninjau diff + tampilan sebelum commit dan lanjut.

| # | Batch | Bergantung pada | Butuh keputusan pemilik? |
|---|---|---|---|
| 00 | Bootstrap & guardrails | – | – |
| 01 | Design system & storefront shell | 00 | – |
| 02 | Katalog: data, CMS shell, CRUD katalog | 01 | – |
| 03 | Halaman produk & checkout UI (tanpa bayar) | 02 | – |
| 04 | Auth & akun pengguna | 01 | – |
| 05 | Order engine + payment adapter (sandbox) | 03, 04 | OI-01 untuk adapter nyata |
| 06 | Fulfillment supplier + antrean manual | 05 | OI-02 untuk adapter nyata |
| 07 | Saldo, poin, tier & reseller | 05 | – |
| 08 | Promo, flash sale & konten CMS | 03, 05 | – |
| 09 | Notifikasi, lacak pesanan, ulasan | 06 | OI-03 untuk WA |
| 10 | Dashboard, laporan, rekonsiliasi, audit | 06, 07 | – |
| 11 | Hardening, SEO, performa, launch readiness | semua | OI legal |

---

## BATCH 00 — Bootstrap & guardrails

> BATCH 00 — Bootstrap repo Rusydani Diamond. Baca seluruh `core_docs/`. Verifikasi versi stabil Next.js, Tailwind v4, Prisma, Better Auth, pg-boss, Vitest, Playwright dari dokumentasi resmi dan catat di `03_MEMORY.md`. Buat npm workspace (`apps/web`, `apps/worker`), TypeScript strict, ESLint, Prettier, Zod, Prisma + Postgres, Vitest, Playwright, `compose.yaml` (postgres, minio, mailpit; port hanya loopback), `.env.example`, routing i18n `/id` & `/en` dengan kamus bertipe, halaman placeholder minimal (latar `--void`, logo teks, tanpa desain final), endpoint `GET /api/health` tanpa rahasia, error boundary, CI. Tambahkan `tests/unit/design-guard.test.ts` yang menolak `rounded-full` (kecuali allow-list), `bg-gradient-`, `backdrop-blur`, `shadow-xl/2xl`, dan hex di `components/`. Jalankan install/lint/typecheck/test/build. STOP.

**AC:** app jalan, switch id/en, tes lulus, rahasia di-ignore, guard desain aktif.

## BATCH 01 — Design system & storefront shell

> BATCH 01 — Implementasikan `07_DESIGN_SYSTEM.md`: salin `design/tokens.css` apa adanya ke `apps/web/src/styles/` (token di `globals.css` + keyframes di `motion.css`) dan petakan ke Tailwind `@theme` tanpa mengubah nilai, Lexend variable + JetBrains Mono self-host (verifikasi dukungan `tnum` Lexend; bila tidak ada, sel digit lebar tetap), utilitas `.chamfer`, `.num`, `.grid-texture`, `motion.css` dengan token & keyframes dari `08_ANIMATION_SPEC.md`. Komponen UI: Button (primary/secondary/danger/ghost), TextField, SegmentedTabs, Tag, Dialog, Toast, Skeleton, EmptyState, RollingNumber, Countdown, CodeBadge. Store shell: Header (G1), Footer, pemilih bahasa yang mempertahankan rute & query, halaman beranda dengan data **statis dari fixture** (banner H1/H2, flash sale H3/H4, terlaris, tab kategori H8, grid GameCard H5–H7). Halaman `/dev/ui` (non-production) memamerkan semua komponen & state. Cocokkan dengan `design/mockup.html`. Playwright: 1440 & 390 tanpa overflow, reduced motion. STOP.

**AC:** beranda mirip mockup, semua komponen punya state lengkap, guard desain lulus.

## BATCH 02 — Katalog + CMS shell

> BATCH 02 — Migrasi Prisma untuk Category, Game, AccountSchema, SkuGroup, Sku, SkuPrice, Supplier, SkuSupplier, Banner, Setting, CmsUser/peran, AuditLog (append-only trigger). Bangun CMS shell gaya roc_tax (`09_CMS_SPEC.md` §1–2): beranda modul, navbar, sidebar, command palette dasar, `ListPage`, `FormPage`, `Wizard`, `Combobox`, `FormField` + `fields.ts`, `codes.ts`. CRUD: Kategori, Game (field bilingual, upload gambar ke storage), Skema input akun, Grup SKU, SKU (harga per tier, mode manual/markup dengan pembulatan, guard rugi), Banner. Izin di server, audit log. Login CMS sementara via seed owner dev (auth penuh di Batch 04). Beranda storefront kini membaca data DB. Seed dev `npm run db:seed:dev` (data DEMO, nama game generik/placeholder). Tes: integration CRUD + izin, unit pricing. STOP.

**AC:** admin bisa membuat game + SKU + harga dan langsung tampil di storefront.

## BATCH 03 — Halaman produk & checkout UI

> BATCH 03 — Halaman `/[locale]/topup/[slug]` sesuai PRD §6.3 dan animasi C1–C17: header produk, langkah 1–5, form akun dinamis dari AccountSchema dengan validasi regex, cek ID via `checkAccount` adapter `SANDBOX_FAKE` (rate limited, cache), ItemCard per grup, PaymentGroup dengan total per opsi (dari PaymentMethod seed), field promo (validasi nanti di Batch 08 — tampilkan "belum tersedia" yang jujur), kontak WA (normalisasi 62), OrderSummary sticky + MobileCheckoutBar + sheet, dialog konfirmasi. Tombol Bayar memanggil endpoint yang mengembalikan `NOT_IMPLEMENTED` jujur. Tab Cara top up / S&K / Ulasan (kosong). Tes unit perhitungan total (biaya flat + bp, pembulatan), E2E alur pengisian, mobile 390. STOP.

**AC:** pengguna bisa mengisi semua langkah, total benar, UX sesuai mockup, tanpa order dibuat.

## BATCH 04 — Auth & akun pengguna

> BATCH 04 — Better Auth: email+password, email OTP, Google (bila kredensial tersedia, jika tidak tandai NOT_CONFIGURED), verifikasi email, lupa password, sesi & pencabutan, 2FA TOTP (wajib untuk pengguna CMS). Halaman `/auth/*`, `/account` (ringkasan placeholder saldo/poin), `/account/game-ids` CRUD (maks 20), `/account/settings`. CMS: menu Pengguna CMS & peran, ganti login seed dengan auth nyata. Checkout: prefill kontak & ID tersimpan, "Simpan ID ini". Tes: isolasi data antar pengguna, izin CMS, 2FA. STOP.

## BATCH 05 — Order engine + payment (sandbox)

> BATCH 05 — Migrasi Order, OrderLine, Payment, OrderEvent, WebhookEvent, OutboxJob, PaymentMethod (CMS CRUD). `POST /api/orders` dengan idempotency key, rate limit, Turnstile, price lock, `PRICE_CHANGED`. `transitionOrder()` state machine + outbox. Adapter `PaymentGateway` + `SANDBOX_FAKE` (tombol "Simulasikan bayar" hanya non-production) — bila pemilik sudah memberi dokumentasi & kredensial sandbox gateway pilihan (OI-01), implementasikan adapter nyatanya dari dokumentasi resmi. Halaman `/order/[invoice]?t=` sesuai PRD §6.4 + animasi P1–P6, SSE status, kedaluwarsa via job, rekonsiliasi `getStatus` tiap 5 menit. CMS: list & form Pesanan (tanpa aksi fulfillment). Tes: 10 order paralel idempotent, webhook palsu ditolak, webhook ganda diabaikan, nominal beda → ON_HOLD, kedaluwarsa. STOP.

## BATCH 06 — Fulfillment & antrean manual

> BATCH 06 — Adapter `Supplier` + `SANDBOX_FAKE` (skenario: sukses, pending→callback, temporary, invalid target, saldo habis) — adapter nyata hanya dari dokumentasi resmi (OI-02). Job `fulfill`, retry/backoff, `checkStatus`, callback terverifikasi, sinkron harga modal (cron) + guard rugi, alert saldo. Antrean manual: ManualTask, Kanban CMS, SLA, bukti screenshot, timeline ke pembeli (PAY-09). Aksi CMS: proses ulang, ganti supplier, tandai sukses manual (bukti wajib). Layar sukses/gagal P7–P8. Tes semua skenario + idempotensi. STOP.

## BATCH 07 — Saldo, poin, tier, reseller

> BATCH 07 — WalletAccount/WalletEntry/PointEntry append-only dengan row lock. Isi saldo via gateway, bayar pakai saldo (atomik), refund ke saldo (otomatis dari Batch 06 + manual CMS dengan ambang per peran), penyesuaian saldo dengan alur ajukan/setujui. Poin: earn saat SUCCESS, redeem maks 50%, kedaluwarsa FIFO (cron). Tier harga aktif saat login. Pendaftaran reseller (biaya aktivasi atau persetujuan manual sesuai setting). Halaman akun saldo/poin + animasi A1–A2. Tes konkurensi saldo (double spend), refund unik per order. STOP.

## BATCH 08 — Promo, flash sale, konten

> BATCH 08 — PromoCode + PromoRedemption (reservasi atomik, lepas saat kedaluwarsa), semua batasan PRD §7.7, field promo di checkout aktif. FlashSale (wizard CMS, kuota atomik, strip beranda). Konten CMS: Halaman, FAQ, teks SEO, footer, pengumuman, alias pencarian; S&K & cara top up per game tampil di tab produk. Pencarian instan CAT-01/02. Tes kuota promo paralel, kombinasi promo+flash sale. STOP.

## BATCH 09 — Notifikasi, lacak, ulasan

> BATCH 09 — Adapter notifikasi email (SMTP) + WhatsApp (adapter nyata bila OI-03 diputuskan, jika tidak NOT_CONFIGURED), template ID/EN di CMS dengan uji kirim, event sesuai PRD §6.9, pengingat bayar. `/track` dengan rate limit. Ulasan (REV-01/02) + moderasi CMS + agregat rating di halaman produk (schema.org). Riwayat pesanan akun. STOP.

## BATCH 10 — Dashboard, laporan, rekonsiliasi

> BATCH 10 — Dashboard CMS (`09_CMS_SPEC.md` §7, pakai skill dataviz), laporan penjualan/laba/metode/supplier/antrean manual dengan ekspor CSV aman formula, wizard rekonsiliasi (`10_PAYMENT_FULFILLMENT.md` §4), log audit viewer, blacklist & aturan fraud (ON_HOLD untuk order besar akun baru), blok kepercayaan beranda dari data nyata (HOME-07). STOP.

## BATCH 11 — Hardening & launch readiness

> BATCH 11 — Audit keamanan (CSP, header, rate limit, IDOR, webhook), performa (LCP/INP budget PRD §9, ukuran JS, gambar), SEO (meta/OG per bahasa, hreflang, sitemap, schema), aksesibilitas WCAG 2.2 AA, uji beban 50 order/menit, backup & restore DB, runbook insiden (saldo supplier habis, gateway down), checklist rilis. Laporkan open item legal yang tersisa. STOP.
