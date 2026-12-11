# 11 — Tes & Penerimaan

## 1. Lapisan tes

| Lapisan | Alat | Wajib mencakup |
|---|---|---|
| Unit | Vitest | Perhitungan harga/biaya/diskon/poin (BigInt, pembulatan), markup, guard rugi, state machine transisi, normalisasi nomor WA, regex skema akun, format Rupiah/tanggal id & en |
| Integration | Vitest + Postgres `*_test` | Pembuatan order idempotent, 10 order paralel, saldo double-spend, kuota promo paralel, webhook (valid/palsu/ganda/nominal beda/setelah kedaluwarsa), fulfillment semua skenario sandbox, izin CMS per peran, append-only trigger |
| E2E | Playwright | Alur tamu QRIS → sukses (sandbox), bayar saldo, produk manual via Kanban, kedaluwarsa → buat ulang, lacak pesanan, ganti bahasa di tengah checkout, CMS buat game+SKU → tampil |
| Visual | Playwright screenshot | Beranda, produk, pembayaran, sukses, CMS list/form — 1440 & 390, dibandingkan baseline |
| Aksesibilitas | `@axe-core/playwright` | 0 pelanggaran serius di halaman utama |
| Motion | Playwright `reducedMotion: 'reduce'` | Tidak ada animasi > 150ms |
| Desain | `design-guard.test.ts` | Tidak ada `rounded-full` (kecuali allow-list), `bg-gradient-`, `backdrop-blur`, `shadow-xl/2xl`, hex di komponen, font selain Lexend/JetBrains Mono |
| Beban | k6 / autocannon | 50 order/menit 10 menit: 0 order ganda, 0 status salah |

## 2. Skenario penerimaan MVP (Given / When / Then)

1. **Checkout tamu QRIS** — Given game dengan cek ID, When pengguna mengisi ID valid, memilih 86 Diamond, QRIS, WA, lalu bayar di sandbox, Then halaman order berubah ke Selesai tanpa refresh dan WA/email terkirim (atau tercatat di mailpit).
2. **ID salah** — When cek ID gagal, Then tombol Beli menampilkan "Lengkapi dulu: Data akun" dan order tidak bisa dibuat.
3. **Harga berubah** — Given admin mengubah harga setelah halaman dibuka, When pengguna klik Bayar, Then muncul harga baru dan konfirmasi ulang; tidak ada order dengan harga lama.
4. **Double click** — When tombol Bayar diklik 5× cepat, Then hanya 1 order.
5. **Webhook ganda** — When gateway mengirim event paid 3×, Then 1 fulfillment, 1 kredit poin.
6. **Supplier gagal final** — Then order Gagal → Dikembalikan, saldo bertambah tepat total, notifikasi terkirim.
7. **Bayar pakai saldo paralel** — Given saldo Rp 50.000, When 2 order Rp 30.000 dibuat bersamaan, Then tepat 1 berhasil.
8. **Produk manual** — Admin memindahkan kartu Kanban ke Selesai dengan bukti; pembeli melihat timeline & notifikasi.
9. **Kedaluwarsa** — Setelah masa berlaku, status Kedaluwarsa, kuota promo dilepas, "Buat pesanan ulang" mengisi ulang form.
10. **Izin CMS** — Peran CS tidak bisa mengubah harga; API mengembalikan 403 walau UI dimanipulasi.
11. **Bilingual** — Seluruh alur 1 di `/en` tanpa string Indonesia tersisa (kecuali konten CMS yang belum diterjemahkan, ditandai).
12. **Mobile** — Alur 1 di 390px: bottom bar terlihat, tidak ada overflow horizontal.
