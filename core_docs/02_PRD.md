# 02 — PRD: Rusydani Diamond

| | |
|---|---|
| Produk | **Rusydani Diamond** — platform top up game & produk digital |
| Versi dokumen | 1.0 — 2026-12-11 |
| Status | Draft untuk Batch 00 |
| Bahasa produk | Bahasa Indonesia (default `/id`), English (`/en`) |
| Mata uang / zona waktu | IDR, Asia/Jakarta (WIB). Timestamp DB disimpan UTC |
| Dokumen terkait | `06_USER_FLOWS.md`, `07_DESIGN_SYSTEM.md`, `08_ANIMATION_SPEC.md`, `09_CMS_SPEC.md`, `10_PAYMENT_FULFILLMENT.md` |

> **EN summary.** Rusydani Diamond is a dark-mode, bilingual game top-up store. A player picks a game, enters their in-game ID (verified against the game where the supplier supports it), picks a denomination, pays (QRIS, virtual account, e-wallet, retail outlet, store balance), and receives the item automatically through an H2H supplier, or through a manual queue for items like gift skins. A CMS lets operators manage catalog, prices per tier, suppliers, payments, promos, content and manual orders.

---

## 1. Latar belakang & masalah

Referensi yang dipelajari: maplecgg.com (storefront + halaman beli "Gift Skin") dan codashop.com (halaman Mobile Legends).

| Masalah di referensi | Dampak ke pengguna | Jawaban Rusydani Diamond |
|---|---|---|
| Modal S&K besar menutupi halaman saat dibuka | Pengguna harus menutup popup sebelum bisa beli; teks panjang tidak dibaca | S&K jadi panel lipat ringkas (3 poin terpenting + "Lihat semua"). Tidak ada popup saat halaman dibuka |
| Kolom kiri berisi teks panjang (Cara Order, S&K) sejajar form | Mata terpecah, form terdorong ke bawah | Instruksi dipindah ke langkah yang relevan (hint di bawah field). Kolom kanan = **Ringkasan Pesanan** yang lengket (sticky) |
| Harga dan biaya baru jelas di akhir; peringatan "Belum ada item produk yang dipilih" warna oranye | Pengguna tidak tahu total sampai tombol beli | Total dihitung langsung di ringkasan sejak nominal dipilih, termasuk biaya metode bayar per opsi |
| Kartu nominal kecil, teks padat, ikon "MANUAL" mirip tombol | Sulit membandingkan | Kartu nominal dengan hierarki jelas: jumlah item → harga → harga coret/diskon → label pengiriman (Otomatis/Manual) |
| Ungu dominan, gradien, banyak dekorasi | Terasa generik, kontras teks rendah | Dark netral + hijau neon hanya untuk aksi & sukses, merah peach untuk promo & error |
| Codashop terang, padat promo | Kontras baik tapi tidak "gamer" | Kepadatan informasi codashop (jumlah + bonus + harga coret) diambil, nuansa dark HUD dari kita |
| Pemeriksaan ID tidak terlihat | Risiko salah kirim | Cek nickname sebelum bayar (bila supplier mendukung), tampilkan nama akun untuk konfirmasi |

## 2. Tujuan & metrik sukses

| Tujuan | Metrik | Target 3 bulan setelah rilis |
|---|---|---|
| Checkout cepat | Median waktu dari buka halaman game → order dibuat | ≤ 45 detik |
| Konversi | Order dibuat / sesi yang membuka halaman game | ≥ 12% |
| Pembayaran tuntas | Order dibayar / order dibuat | ≥ 70% |
| Pengiriman otomatis cepat | Median dibayar → sukses (produk otomatis) | ≤ 60 detik |
| Kegagalan rendah | Order gagal setelah dibayar / order dibayar | ≤ 1,5% |
| Kepercayaan | Rating rata-rata ulasan | ≥ 4,7 / 5 |
| Operasional | Waktu admin memproses antrean manual (median) | Sesuai SLA produk (mis. gift skin ≤ 10 hari, top up manual ≤ 30 menit) |

## 3. Persona

| Persona | Konteks | Kebutuhan utama |
|---|---|---|
| **Raka — gamer kasual** (17, pelajar) | HP Android kelas menengah, data seluler, bayar QRIS/e-wallet, top up 20–100 ribu | Cepat, murah, jelas ID mana yang diisi, bukti bayar |
| **Sinta — gamer reguler** (24, karyawan) | Top up rutin beberapa game, kadang beli Weekly Pass | Simpan ID akun, riwayat, poin/cashback |
| **Bima — reseller** (29) | Jual ulang ke teman/komunitas, puluhan transaksi per hari | Harga reseller, saldo deposit, transaksi cepat tanpa biaya admin |
| **Admin Ops** | Memantau order, memproses order manual, menangani komplain | Antrean jelas, aksi cepat (retry, refund, tandai sukses), audit |
| **Finance** | Rekonsiliasi pembayaran vs supplier, laba per produk | Laporan, ekspor CSV, selisih terlihat |
| **Owner / Superadmin** | Atur harga, supplier, metode bayar, promo, konten | Pengaturan mudah, peran & izin, log perubahan |

## 4. Ruang lingkup

### 4.1 MVP (rilis 1)

- Storefront dark, bilingual, responsif (mobile-first).
- Katalog: game, kategori (Games, Voucher, Pulsa & Data, E-Wallet, Live Streaming, Login/Joki), pencarian.
- Halaman produk dengan checkout 1 halaman (5 langkah) + Ringkasan Pesanan sticky.
- Validasi ID akun + server/zona, cek nickname bila supplier mendukung.
- Checkout tanpa login (guest) dengan nomor WhatsApp; login opsional.
- Pembayaran via 1 payment gateway (adapter): QRIS, Virtual Account, e-wallet, gerai retail. Saldo akun.
- Halaman pembayaran (QR / nomor VA / deeplink e-wallet), hitung mundur kedaluwarsa.
- Pengiriman otomatis via 1 supplier H2H (adapter) + antrean manual.
- Lacak pesanan (nomor invoice + nomor WA), invoice publik dengan token.
- Notifikasi status ke WhatsApp/email (adapter; boleh email dulu bila WA belum siap).
- Akun: daftar/masuk (email + OTP / Google), riwayat, ID game tersimpan, saldo, poin.
- Tier harga: Publik, Member, Reseller.
- Kode promo + flash sale.
- Ulasan per produk (hanya pembeli dengan order sukses).
- CMS lengkap (lihat `09_CMS_SPEC.md`).

### 4.2 Fase 2

- Supplier kedua + fallback otomatis per SKU.
- Referral, misi harian, level member (Bronze/Silver/Gold).
- API untuk reseller (H2H keluar), webhook reseller.
- PWA (install ke home screen), push notification.
- Gift card fisik/voucher kode (stok kode di CMS).
- Live chat terintegrasi (saat ini: tombol WhatsApp CS).

### 4.3 Di luar lingkup

- Jual-beli akun game, joki rank (risiko ToS publisher) — tidak di MVP.
- Aplikasi native Android/iOS.
- Kripto sebagai metode bayar.
- Menyimpan password akun game. Produk "Login" (via login akun) tetap dijual, tetapi data login dikirim pelanggan ke admin lewat WhatsApp setelah membayar (D-055).

## 5. Arsitektur informasi (sitemap storefront)

```
/[locale]
├─ /                         Beranda
├─ /games                    Semua game & produk (filter kategori)
├─ /search?q=                Hasil pencarian
├─ /topup/[slug]             Halaman produk + checkout
├─ /order/[invoice]          Halaman pembayaran & status (akses via token)
├─ /track                    Lacak pesanan (invoice + no. WA)
├─ /promo                    Promo & flash sale aktif
├─ /leaderboard              Top pembeli bulan ini (opsional, nama disamarkan)
├─ /reseller                 Info & daftar reseller
├─ /help                     FAQ, cara bayar, kontak CS
├─ /page/[slug]              Halaman CMS (Tentang, S&K, Kebijakan Privasi)
├─ /auth/(sign-in|sign-up|verify|forgot)
└─ /account
   ├─ /                      Ringkasan (saldo, poin, tier)
   ├─ /orders                Riwayat pesanan
   ├─ /balance               Saldo: isi saldo & mutasi
   ├─ /points                Poin: perolehan & penukaran
   ├─ /game-ids              ID game tersimpan
   └─ /settings              Profil, keamanan, bahasa
```

CMS di `/[locale]/cms/...` — detail di `09_CMS_SPEC.md`.

## 6. Kebutuhan fungsional

Format: **ID — kebutuhan** lalu kriteria penerimaan (AC).

### 6.1 Beranda

- **HOME-01 Header**: logo, pencarian (ikon di mobile, field di desktop), pemilih bahasa ID/EN, tombol Masuk/Daftar atau avatar + saldo.
- **HOME-02 Hero banner**: carousel maks 5 slide dari CMS, rasio 16:6 desktop / 4:3 mobile, auto-geser 6 detik, berhenti saat hover/touch. Indikator berupa garis segmen (progress bar per slide), bukan titik.
- **HOME-03 Flash sale strip**: tampil hanya bila ada flash sale aktif. Hitung mundur `HH:MM:SS`, kuota tersisa sebagai bar, harga coret.
- **HOME-04 Terlaris bulan ini**: 8 produk dihitung otomatis dari order sukses 30 hari (bisa di-override CMS). Tampil sebagai baris horizontal yang bisa digeser di mobile, grid 4×2 di desktop.
- **HOME-05 Katalog**: tab kategori (segmented control persegi, **bukan pill**) + grid kartu game 3:4. Desktop 6 kolom, tablet 4, mobile 3. Tombol "Tampilkan lebih banyak" memuat 18 berikutnya.
- **HOME-06 Jalur cepat "Lanjutkan top up"**: bila pengguna pernah order di perangkat ini / akunnya, tampilkan 3 game terakhir + ID tersimpan, satu klik ke checkout terisi.
- **HOME-07 Blok kepercayaan**: 4 fakta angka dari data asli (total transaksi sukses, rata-rata waktu kirim, rating, metode bayar). Tidak boleh angka karangan; bila data < ambang, blok disembunyikan.
- **HOME-08 SEO text**: konten panjang dari CMS, dilipat (tampil 3 baris + "Baca selengkapnya").
- **HOME-09 Footer**: peta situs, metode pembayaran (logo dari CMS), kontak CS, sosial media, alamat badan usaha.

AC: LCP ≤ 2,0 detik di 4G simulasi (Moto G Power), tidak ada layout shift > 0,05; seluruh teks dari kamus i18n.

### 6.2 Pencarian & katalog

- **CAT-01** Pencarian instan (debounce 200 ms) menampilkan maks 8 hasil di dropdown: ikon game, nama, kategori. Enter → halaman hasil.
- **CAT-02** Pencarian toleran salah ketik & alias (mis. "ml", "mlbb" → Mobile Legends). Alias diatur di CMS.
- **CAT-03** Halaman `/games` filter kategori + urut (Populer, A–Z, Terbaru). Tanpa paginasi angka; infinite load dengan tombol.
- **CAT-04** Game yang sedang gangguan supplier menampilkan label "Gangguan" (warna peach) dan tidak bisa checkout.

### 6.3 Halaman produk & checkout (inti produk)

Layout desktop: kolom kiri 8/12 berisi langkah, kolom kanan 4/12 **Ringkasan Pesanan** sticky. Mobile: langkah bertumpuk, ringkasan jadi **bottom bar** (total + tombol) yang bisa ditarik jadi sheet.

Header produk: cover game, nama, publisher, badge pengiriman ("Otomatis · ±1 menit" / "Manual · 8–10 hari"), rating, jumlah terjual. Di bawahnya 3 jaminan ringkas (ikon garis + teks), **bukan** strip penuh dengan 4 ikon generik.

Langkah:

**Langkah 1 — Data akun**
- **CHK-01** Field mengikuti skema per game dari CMS (mis. `User ID` + `Zone ID`; `UID` + pilihan `Server`; hanya `Nomor HP`). Tiap field punya hint & tombol "?" yang membuka gambar contoh cara menemukan ID.
- **CHK-02** Validasi format lokal (regex per game dari CMS) saat blur.
- **CHK-03** Bila supplier mendukung cek akun: tombol "Cek ID" otomatis terpicu saat semua field valid (debounce 600 ms). Hasil: nickname tampil dalam kotak konfirmasi hijau. Gagal: pesan peach "ID tidak ditemukan. Periksa User ID dan Zone ID." Bila supplier tidak mendukung: tampilkan catatan "Pastikan ID benar. Kesalahan ID bukan tanggung jawab kami." dan checkbox konfirmasi wajib.
- **CHK-04** Pengguna login: dropdown "ID tersimpan" + checkbox "Simpan ID ini".
- **CHK-05** Produk manual dengan input tambahan (mis. Gift Skin: Nickname, Nama Hero & Skin) — field tambahan dari skema CMS.

**Langkah 2 — Pilih nominal**
- **CHK-06** Nominal dikelompokkan sub-kategori dari CMS (mis. "Diamond", "Weekly Pass", "Recharge Bonus", "Skin"). Sub-kategori = tab persegi; di mobile scroll horizontal.
- **CHK-07** Kartu nominal: ikon item, jumlah (besar, angka tabular), rincian bonus (kecil, "86 + 8 bonus"), harga final tier pengguna, harga coret + persen diskon (peach) bila ada, label "Otomatis" / "Manual", badge "Terlaris" (maks 2 per game) dari CMS. Poin yang didapat ditampilkan kecil.
- **CHK-08** Kartu stok habis / gangguan: redup, tidak bisa dipilih, label alasan.
- **CHK-09** Jumlah (qty) hanya untuk produk yang diizinkan CMS (mis. voucher), stepper 1–10.
- **CHK-10** Memilih nominal langsung memperbarui ringkasan (animasi angka, lihat `08_ANIMATION_SPEC.md`).

**Langkah 3 — Metode pembayaran**
- **CHK-11** Grup: Saldo Rusydani (hanya login), QRIS, E-Wallet, Virtual Account, Gerai Retail. Grup bisa dilipat; grup berisi pilihan terakhir pengguna terbuka otomatis.
- **CHK-12** Setiap opsi menampilkan **total akhir** untuk nominal terpilih (harga + biaya), bukan hanya biaya. Opsi termurah diberi label "Termurah".
- **CHK-13** Opsi yang tidak memenuhi batas min/maks nominal gateway dinonaktifkan dengan alasan ("Minimal Rp10.000").
- **CHK-14** Toggle "Pakai poin" (login) mengurangi total sesuai aturan poin (§7.6).

**Langkah 4 — Kode promo**
- **CHK-15** Field + tombol "Pakai". Hasil: baris diskon muncul di ringkasan, atau pesan alasan gagal (kedaluwarsa, kuota habis, tidak berlaku untuk produk/metode ini, minimal transaksi). Promo terlihat publik ditampilkan sebagai saran yang bisa diklik.

**Langkah 5 — Kontak**
- **CHK-16** Nomor WhatsApp wajib (format Indonesia, dinormalisasi ke `62…`). Email opsional (wajib bila WA dimatikan di pengaturan). Terisi otomatis untuk pengguna login.

**Ringkasan Pesanan (sticky)**
- **CHK-17** Isi: game + nominal, ID & nickname, metode bayar, subtotal, biaya, diskon promo, potongan poin, **Total** (tebal, besar), poin yang akan didapat.
- **CHK-18** Tombol "Beli Sekarang" aktif hanya bila semua langkah valid. Saat nonaktif, tampil daftar langkah yang belum lengkap (klik → scroll ke langkah) — menggantikan peringatan oranye generik.
- **CHK-19** Klik "Beli Sekarang" → dialog konfirmasi: ringkasan + "Pastikan ID benar" + S&K produk (3 poin + tautan) + checkbox setuju (khusus produk manual / tanpa cek ID). Tombol "Bayar Rp…".
- **CHK-20** reCAPTCHA/Turnstile tak terlihat; challenge hanya bila skor risiko tinggi.
- **CHK-21** Server membuat order: harga dikunci dari price list tier saat itu, idempotency key dari klien mencegah order ganda karena double-click.

**Info produk**
- **CHK-22** Di bawah langkah: tab "Cara top up", "Syarat & ketentuan", "Ulasan" (konten CMS per game). Tidak ada modal otomatis.
- **CHK-23** "Top up game lainnya" — 6 game terkait.

### 6.4 Halaman pembayaran & status pesanan

- **PAY-01** URL `/order/[invoice]?t=[token]`. Token acak 32 byte; tanpa token hanya bisa via `/track` (invoice + nomor WA).
- **PAY-02** Stepper status horizontal: Menunggu Pembayaran → Dibayar → Diproses → Selesai. Gagal/kedaluwarsa ditampilkan sebagai cabang peach.
- **PAY-03** Instruksi sesuai metode:
  - QRIS: gambar QR besar (min 260 px), tombol "Unduh QR", nominal, catatan "Bisa dibayar dengan semua e-wallet & m-banking".
  - VA: nomor VA monospace besar + tombol salin, instruksi per kanal (ATM / m-banking / internet banking) dalam akordeon.
  - E-wallet: tombol buka aplikasi (deeplink) di mobile, QR di desktop.
  - Gerai retail: kode bayar + barcode.
- **PAY-04** Hitung mundur kedaluwarsa (default 60 menit QRIS/e-wallet, 24 jam VA/retail; diatur CMS). < 5 menit → angka berubah peach.
- **PAY-05** Status diperbarui otomatis (SSE atau polling 5 detik, berhenti saat final). Tidak perlu refresh.
- **PAY-06** Selesai: kartu sukses dengan detail item, serial/kode (bila voucher), waktu kirim, tombol "Beli lagi" (prefill), "Beri ulasan", "Unduh invoice (PDF)".
- **PAY-07** Gagal setelah dibayar: pesan jelas + status pengembalian ("Dana dikembalikan ke Saldo Rusydani dalam 1×24 jam" atau "Tim kami memproses ulang") + tombol CS WhatsApp berisi template invoice.
- **PAY-08** Kedaluwarsa: tombol "Buat pesanan ulang" (prefill semua data).
- **PAY-09** Produk manual: tampilkan posisi antrean & estimasi, riwayat status dari admin.

### 6.5 Lacak pesanan

- **TRK-01** Form invoice + 4 digit terakhir nomor WA → redirect ke halaman status. Rate limit 10/jam/IP.
- **TRK-02** Riwayat pesanan publik tidak pernah ditampilkan tanpa verifikasi.

### 6.6 Akun pengguna

- **ACC-01** Daftar/masuk: email + password, email OTP, atau Google. Verifikasi email wajib sebelum memakai saldo.
- **ACC-02** Ringkasan akun: saldo, poin, tier, progres ke tier berikutnya (fase 2), 5 pesanan terakhir.
- **ACC-03** Riwayat pesanan: list dengan filter status/game/tanggal, detail = halaman status.
- **ACC-04** ID game tersimpan: CRUD, label bebas ("Akun utama"), maks 20.
- **ACC-05** Saldo: isi saldo via gateway (nominal min/maks dari CMS), mutasi (ledger) tak bisa diubah, filter & ekspor CSV.
- **ACC-06** Poin: mutasi perolehan/penukaran/kedaluwarsa.
- **ACC-07** Keamanan: ganti password, sesi aktif (cabut), 2FA TOTP opsional (wajib untuk reseller dengan saldo > ambang).
- **ACC-08** Hapus akun: dengan saldo 0 atau setelah penarikan diproses; data transaksi disimpan sesuai kewajiban hukum, data pribadi dianonimkan.

### 6.7 Reseller

- **RSL-01** Daftar reseller: dari akun terverifikasi, biaya aktivasi (nominal dari CMS, dibayar via gateway/saldo) atau persetujuan manual (pilihan di CMS).
- **RSL-02** Harga tier Pro (reseller) berlaku otomatis di semua halaman saat login.
- **RSL-03** Metode "Saldo" tanpa biaya admin.
- **RSL-04** Fase 2: API key, endpoint order & cek status, webhook, IP whitelist.

### 6.8 Ulasan

- **REV-01** Hanya pemilik order sukses, 1 ulasan per order, 1–5 bintang + teks ≤ 300 karakter.
- **REV-02** Nama ditampilkan tersamarkan ("Ra***a"). Moderasi di CMS (sembunyikan, balas).

### 6.9 Notifikasi

| Event | WhatsApp | Email | In-app |
|---|---|---|---|
| Order dibuat (dengan link bayar) | ✓ | ✓ | – |
| Pembayaran diterima | ✓ | ✓ | ✓ |
| Order selesai (+ kode voucher) | ✓ | ✓ | ✓ |
| Order gagal / refund | ✓ | ✓ | ✓ |
| Order manual: update status | ✓ | ✓ | ✓ |
| Pengingat bayar (15 menit sebelum kedaluwarsa) | ✓ | – | – |
| Saldo masuk / keluar | – | ✓ | ✓ |

Template per bahasa diatur di CMS. Pengguna tamu menerima sesuai bahasa saat checkout.

### 6.10 Bahasa (i18n)

- **I18N-01** Rute `/id` (default) dan `/en`. Pengalihan `/` → bahasa dari cookie, lalu `Accept-Language`, lalu `id`.
- **I18N-02** Pindah bahasa mempertahankan halaman, query dan state checkout.
- **I18N-03** Konten CMS (nama produk, deskripsi, S&K, banner, FAQ, halaman) punya field `id` dan `en`; bila `en` kosong, tampil `id` dengan penanda di CMS "Belum diterjemahkan".
- **I18N-04** Format angka/tanggal: `Rp 12.500` dan `11 Des 2026, 14.05 WIB` (id); `IDR 12,500` dan `11 Dec 2026, 2:05 PM WIB` (en).

Contoh microcopy inti:

| Kunci | ID | EN |
|---|---|---|
| `checkout.step.account` | Data akun | Account details |
| `checkout.step.item` | Pilih nominal | Choose amount |
| `checkout.step.payment` | Metode pembayaran | Payment method |
| `checkout.step.promo` | Kode promo | Promo code |
| `checkout.step.contact` | Kontak | Contact |
| `checkout.idFound` | Akun ditemukan: {nickname} | Account found: {nickname} |
| `checkout.idNotFound` | ID tidak ditemukan. Periksa User ID dan Zone ID. | ID not found. Check your User ID and Zone ID. |
| `checkout.missing` | Lengkapi dulu: {steps} | Complete first: {steps} |
| `checkout.buy` | Beli Sekarang | Buy Now |
| `checkout.pay` | Bayar {amount} | Pay {amount} |
| `order.waiting` | Menunggu pembayaran | Waiting for payment |
| `order.paid` | Pembayaran diterima | Payment received |
| `order.processing` | Sedang dikirim ke akunmu | Sending to your account |
| `order.success` | Berhasil! Item sudah masuk | Done! Your item has arrived |
| `order.failedRefund` | Gagal dikirim. Dana dikembalikan ke Saldo Rusydani. | Delivery failed. Funds returned to your Rusydani Balance. |
| `order.expired` | Waktu pembayaran habis | Payment time expired |
| `common.cheapest` | Termurah | Cheapest |
| `common.auto` | Otomatis | Instant |
| `common.manual` | Manual | Manual |

## 7. Aturan bisnis

### 7.1 Harga

- Setiap SKU punya **harga modal** (dari supplier, sinkron berkala) dan **harga jual per tier** (Common, Reseller — D-053).
- Mode harga jual per SKU: `manual` (angka tetap) atau `markup` (modal + persen/nominal, dibulatkan ke atas kelipatan Rp 1/100/500 sesuai pengaturan).
- Guard rugi: bila harga modal baru > harga jual, SKU otomatis nonaktif dan admin mendapat alert. Pengecualian: SKU yang ditandai boleh di bawah modal (D-056).
- Batas beli mingguan per SKU: per akun website dan per ID game, wajib masuk, reset Minggu 00.00 WIB (D-056).
- Harga yang tampil = harga tier pengguna. Harga dikunci di `order.lines` saat order dibuat.

### 7.2 Biaya metode bayar

- Per metode: biaya tetap + persen, siapa yang menanggung (pembeli / toko), min & maks nominal.
- Total = subtotal − diskon − potongan poin + biaya (bila ditanggung pembeli). Pembulatan ke atas ke Rp 1.
- Semua aritmatika integer Rupiah; persen disimpan dalam basis poin (1% = 100 bp).

### 7.3 Masa berlaku order

- Default 60 menit (QRIS/e-wallet), 24 jam (VA/retail). Kedaluwarsa → status `EXPIRED`, kuota promo & poin yang dipakai dikembalikan.

### 7.4 Pengiriman

- Otomatis: dikirim ke supplier segera setelah `PAID`. Retry otomatis untuk error sementara (3× backoff 30 dtk / 2 mnt / 10 mnt). Error final → `FAILED` → refund otomatis ke saldo (bila pengaturan aktif) atau masuk antrean "Perlu tindakan" admin.
- Manual: masuk antrean manual dengan SLA per produk; admin mengubah status di CMS, pelanggan menerima notifikasi tiap perubahan.

### 7.5 Refund

- Default ke **Saldo Rusydani** (instan). Refund ke rekening/e-wallet atas permintaan via CS, diproses manual oleh Finance, tercatat di CMS.
- Pengguna tamu: refund ke saldo membuat akun otomatis terikat nomor WA (aktivasi via OTP WA) atau refund manual — keputusan terbuka (lihat `13_DECISIONS_AND_OPEN_ITEMS.md`).

### 7.6 Poin

- Perolehan: persen dari subtotal setelah promo per kategori (dari CMS), dikreditkan saat order `SUCCESS`. Pesanan yang memakai poin tidak mendapat poin (D-073).
- Penukaran: 1 poin = Rp 1 (dapat diubah), maks 50% dari subtotal.
- Kedaluwarsa 12 bulan setelah diperoleh (FIFO).

### 7.7 Promo

- Tipe: persen (dengan batas maks) atau nominal. Batasan: periode, kuota total, kuota per pengguna/nomor WA, minimal transaksi, game/SKU/kategori, metode bayar, tier, khusus pengguna baru.
- Flash sale: harga khusus per SKU dengan kuota & periode; tidak bisa digabung dengan kode promo kecuali diizinkan.
- Kuota promo dipesan saat order dibuat (atomik), dilepas saat kedaluwarsa/batal.

### 7.8 Antifraud & batas

- Rate limit pembuatan order: 10/10 menit per IP dan per nomor WA (dapat diatur).
- Blacklist nomor WA / email / ID game / IP dari CMS.
- Order di atas ambang nominal (mis. Rp 1.000.000) dari pengguna baru → tahan untuk review manual sebelum dikirim.

## 8. Model status

```
Order:        CREATED → AWAITING_PAYMENT → PAID → PROCESSING → SUCCESS
                               │              │          ├→ MANUAL_QUEUE → SUCCESS
                               │              │          └→ FAILED → REFUNDED
                               │              └→ ON_HOLD (review fraud) → PROCESSING | REFUNDED
                               └→ EXPIRED | CANCELLED
Payment:      PENDING → PAID | EXPIRED | FAILED ;  PAID → REFUNDED (parsial/penuh)
Fulfillment:  QUEUED → SENT → SUCCESS | FAILED | RETRYING → … ; MANUAL → IN_PROGRESS → SUCCESS | FAILED
```

Label tampilan (bukan nama teknis): lihat registry kode di `09_CMS_SPEC.md` §6.

## 9. Kebutuhan non-fungsional

| Area | Kebutuhan |
|---|---|
| Performa | LCP ≤ 2,0 s (4G), INP ≤ 200 ms, JS halaman produk ≤ 170 KB gzip. Gambar AVIF/WebP, ukuran responsif |
| Ketersediaan | 99,5% bulanan storefront; webhook endpoint harus tetap menerima walau worker mati (simpan dulu, proses kemudian) |
| Keamanan | HTTPS, CSP ketat, cookie `HttpOnly`/`Secure`/`SameSite=Lax`, verifikasi signature webhook, idempotensi, rahasia hanya di server, audit log CMS, 2FA wajib untuk peran CMS |
| Privasi | Minimasi data (tidak simpan data kartu), nomor WA ditampilkan tersamar di CMS untuk peran non-CS, retensi sesuai UU PDP |
| Aksesibilitas | WCAG 2.2 AA, fokus terlihat (outline hijau 2px), navigasi keyboard penuh, `prefers-reduced-motion` dihormati |
| SEO | SSR/ISR untuk halaman game, meta & OG per game per bahasa, `hreflang`, sitemap, schema.org `Product` + `AggregateRating` |
| Observabilitas | Log terstruktur (tanpa PII), metrik order per status, alert: saldo supplier rendah, tingkat gagal > 5% / 15 menit, webhook error |

## 10. Analitik (event)

`view_home`, `search`, `view_product`, `id_check_result{ok}`, `select_item`, `select_payment`, `apply_promo{ok}`, `begin_checkout`, `order_created`, `payment_success`, `fulfillment_success`, `fulfillment_failed`, `review_submitted`. Tanpa PII; nilai uang dalam IDR integer.

Terwujud (D-077): kunjungan halaman dicatat sendiri dan tampil di CMS › Analitik web. Angka pesanan dan pembayaran diambil dari data pesanan, bukan dari event browser.

## 11. Kepatuhan & risiko

| Risiko | Mitigasi |
|---|---|
| Penggunaan logo/gambar game milik publisher | Pakai aset resmi sesuai pedoman publisher/supplier, cantumkan disclaimer merek dagang, siap mengganti aset dari CMS |
| Pendaftaran PSE (Komdigi) & badan usaha | Open item sebelum rilis publik |
| Pemrosesan pembayaran | Hanya melalui payment gateway berlisensi BI; aplikasi tidak menyimpan data kartu |
| Data pribadi (UU PDP) | Kebijakan privasi, persetujuan, hak hapus, retensi |
| Supplier gagal / saldo habis | Alert saldo, auto-nonaktif SKU, refund ke saldo |
| Penipuan (chargeback, akun curian) | Rate limit, blacklist, review order besar, 2FA |

## 12. Kriteria rilis MVP

- Semua AC di §6 untuk MVP lulus di `11_TEST_AND_ACCEPTANCE.md`.
- Transaksi end-to-end sukses di sandbox gateway + sandbox supplier untuk: QRIS, 1 VA, 1 e-wallet; produk otomatis & manual; refund ke saldo.
- Uji beban: 50 order/menit tanpa order ganda/status salah.
- Open item P0 di `13_DECISIONS_AND_OPEN_ITEMS.md` tertutup.
