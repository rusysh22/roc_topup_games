# Tugas aktif — Batch 03: Halaman produk & checkout UI (tanpa bayar)

> Ingatan kerja sesi. Disuntik ulang otomatis setelah compact/clear. Perbarui centang + hasil setiap selesai satu langkah.
> Status: RENCANA (menunggu "lanjut" dari pemilik)

## Tujuan batch

Halaman `/[locale]/topup/[slug]` (PRD §6.3): pengguna mengisi data akun, memilih nominal, memilih metode bayar, promo (belum aktif), kontak — dengan total akurat per metode — lalu tombol Bayar memanggil endpoint yang jujur mengembalikan `NOT_IMPLEMENTED`. **Belum ada order dibuat.** Animasi C1–C17, hormati reduced motion.

## Rujukan wajib

- `02_PRD.md` §6.3 (CHK-01…CHK-23), §6.4 hanya konteks (payment = Batch 05, DILUAR scope)
- `08_ANIMATION_SPEC.md` C1–C17; `07_DESIGN_SYSTEM.md` §2 (anti-slop), `design/tokens.css`
- `design/mockup.html` layar `#checkout` (baris 537–616, CSS 155–272)
- `04_AGENT_RULES` (uang BigInt, biaya bp, pembulatan diuji; tanpa sukses palsu; i18n; state kosong/error)
- Data: model Batch 02 (Game, AccountSchema, SkuGroup, Sku, SkuPrice) — lihat `prisma/schema.prisma`

## Sub-tugas

- [ ] 1. **Data: model PaymentMethod + loader produk + adapter checkAccount** — file: `prisma/schema.prisma` (+migrasi), `prisma/seed-dev.ts`, `apps/web/src/server/catalog/product.ts`, `apps/web/src/server/supplier/check-account.ts` — AC: `getProduct(slug, tier)` mengembalikan game + field skema akun + grup nominal (harga tier, harga coret, delivery, terlaris); `listPaymentMethods()` dari DB; migrasi `deploy` + seed jalan; `checkAccount` SANDBOX_FAKE (rate-limit + cache in-memory). — rujukan: PRD §6.3 CHK-01/06/07/12, D-022 (model baru), 04 DON'T-2 (adapter fake ditandai)
      Hasil: <typecheck + migrate deploy + seed>
- [ ] 2. **Perhitungan total metode + unit test** — file: `apps/web/src/server/checkout/totals.ts`, `tests/unit/checkout-totals.test.ts` — AC: `methodFee = feeFlat + ceil(subtotal × feeBp / 10000)` (BigInt), `orderTotal`, deteksi termurah, nonaktif bila < min / > maks; unit test: flat saja, bp saja, campuran, pembulatan ceil, ambang min. — rujukan: PRD CHK-12/13, 04 DO-2 (bp + pembulatan diuji)
      Hasil: <npm test>
- [ ] 3. **Rute + header produk (server) + i18n** — file: `apps/web/src/app/[locale]/(store)/topup/[slug]/page.tsx`, `apps/web/src/i18n/messages/{store-id,store-en}.ts` (atau inline), fixtures dibersihkan bila perlu — AC: `/id/topup/<slug>` render header (cover C1, nama, publisher, badge delivery, 2 jaminan garis); slug tidak ada / nonaktif → 404; semua teks dari kamus id+en. — rujukan: PRD §6.3 header, 08 C1, 07 §6 (cover placeholder, OI-05)
      Hasil: <typecheck + E2E smoke 404/200>
- [ ] 4. **Pulau checkout interaktif: langkah 1–5** — file: `apps/web/src/components/store/checkout/*` (account-fields, item-grid, payment-groups, promo-field, contact-field, checkout.tsx) — AC: (1) form akun dinamis dari skema + validasi regex saat blur (C5) + tombol "?" + Cek ID debounce 600ms dengan scanline (C3) → kotak hijau nickname (C4) / goyang peach (C5); supplier tanpa cek → checkbox konfirmasi wajib. (2) subtab grup + ItemCard (C6/C7, harga coret + %). (3) grup bayar akordeon (C10) + total per opsi (C12) + "Termurah" + nonaktif min (C13). (4) promo: field + "Belum tersedia" jujur. (5) WA normalisasi 62. Status langkah "done" (C2). — rujukan: PRD CHK-01…16, 08 C2–C13
      Hasil: <typecheck + lint>
- [ ] 5. **Ringkasan + bar mobile + dialog konfirmasi + tombol Bayar (NOT_IMPLEMENTED)** — file: `apps/web/src/components/store/checkout/summary.tsx`, `mobile-bar.tsx`, `confirm-dialog.tsx`; `apps/web/src/app/api/orders/route.ts` — AC: ringkasan sticky isi CHK-17 dengan total rolling (C8); daftar langkah belum lengkap (CHK-18, C13); tombol aktif hanya bila valid (C12 sweep); MobileCheckoutBar (C14) + sheet (C15); dialog konfirmasi (C16) + S&K; klik Bayar → `POST /api/orders` balas 501 `NOT_IMPLEMENTED` jujur (tanpa order). — rujukan: PRD CHK-17…21, 08 C8/C12–C17, 04 DON'T-13
      Hasil: <typecheck + build>
- [ ] 6. **Tab info + game terkait + tes & QA penuh** — file: `components/store/checkout/info-tabs.tsx`, `related-games.tsx`, `tests/e2e/topup.spec.ts`, `tests/unit/i18n.test.ts` — AC: tab Cara top up / S&K (dari konten game) / Ulasan (state kosong jujur), 6 game terkait; E2E alur isi desktop 1440 + mobile 390 + axe + reduced motion; `design-guard` lulus; semua gerbang hijau; screenshot `design/screenshots/03-*`. — rujukan: PRD CHK-22/23, 11 §1, 07 §2
      Hasil: <format/lint/typecheck/test/build/e2e>

## Keputusan / koreksi pemilik di batch ini (kutip apa adanya)

- "oke, terima kasih, selanjutnya kerjakan project roc_topup_games ini" — lanjut Batch 03.
- (Usulan menunggu konfirmasi) **D-022** — model `PaymentMethod` diperkenalkan di Batch 03 (dibutuhkan untuk total per metode); CMS CRUD-nya tetap di Batch 05.

## Di luar scope (sengaja tidak dikerjakan — bukan karangan)

- Pembuatan order sungguhan, state machine, pembayaran, halaman `/order/[invoice]` → Batch 05.
- Grup bayar "Saldo Rusydani", toggle "Pakai poin", poin yang didapat → butuh saldo/poin (Batch 07). Poin TIDAK ditampilkan dulu agar tidak mengarang aturannya.
- Validasi kode promo sungguhan → Batch 08 (field tampil dengan pesan jujur "belum tersedia").
- Prefill ID/kontak tersimpan + "Simpan ID ini" → butuh auth (Batch 04).
- Rating/angka terjual asli di header → pakai data nyata nanti (Batch 09/10); sekarang tanpa angka karangan.
- CRUD PaymentMethod di CMS → Batch 05.
