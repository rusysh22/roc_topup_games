# Changelog

Format: `## YYYY-MM-DD — Batch NN / jenis` lalu poin singkat. Terbaru di atas.

## 2027-01-02 — Alur negatif pesanan, segel data, analitik & keamanan di CMS

- Pembayaran telat, kurang, lebih, atau tanpa pesanan tidak lagi hilang; refund hanya senilai uang yang diterima; item tidak terbeli dua kali saat supplier lambat (D-075).
- Nominal pesanan, pembayaran lunas, dan jejaknya terkunci di database, disegel tiap menit, dan diperiksa tiap hari (D-076).
- CMS baru: Analitik web; Keamanan berisi ringkasan, riwayat serangan, keutuhan data, serta jejak pesanan & pembayaran (D-077).
- PIN saldo: tebakan serentak tidak bisa lagi melewati batas 5 kali.
- Setelan baru `TRUSTED_PROXY_HOPS` agar alamat IP tidak bisa dipalsukan.

## 2027-01-02 — Skeleton saat pindah halaman

- Toko: halaman game, semua game, pencarian, dan akun menampilkan kerangka halaman begitu diklik. CMS: tiga pola untuk semua layar (D-074).
- Ganti filter, tab, atau halaman tabel: isi lama diredupkan sampai data baru datang.
- Game yang tidak ada tetap berstatus 404.

## 2027-01-02 — Feedback klien: label terjual, bingkai kartu, aturan poin

- Halaman game: badge transaksi sukses diganti teks oranye "393 terjual" di sebelah rating; mulai 1.000 menjadi 1k+, 11k+, 45k+ (D-073).
- Kartu nominal bertag memakai garis setipis kartu biasa; pembedanya cahaya yang mengelilingi bingkai.
- Pesanan yang memakai poin tidak mendapat poin baru; checkout menyembunyikan cashback dan menampilkan keterangannya.

## 2026-12-31 — Rapikan CMS: sidebar, layar kecil, form, keamanan data

- Sidebar menampilkan semua menu, bisa ditutup/dibuka per modul atau sekaligus, dan bisa dicari (D-072).
- Semua layar CMS memakai fondasi yang sama; tabel menjadi kartu di layar sempit; form dan isiannya tidak lagi melebar.
- Batas pemakaian poin (setelan toko) dan nilai kode promo diisi dalam persen biasa, bukan basis poin.
- Bukti kirim dan bukti refund hanya bisa dibuka lewat tautan sementara bertanda tangan.
- Log audit: nomor HP dienkripsi dan disamarkan untuk peran tanpa izin; unduhan CSV data pelanggan dan laporan tercatat.

## 2026-12-31 — Gabung ke master: mode sandbox demo, badge transaksi sukses

- Badge jumlah transaksi sukses di halaman game; gambar panduan User ID di `static/notices`; judul promo beranda "Kode promo terbatas".
- CMS bisa dimasuki dengan username. `CMS_2FA_EXEMPT_EMAILS` (sementara): akun uji masuk CMS tanpa 2FA; kosong = semua wajib 2FA.
- `SANDBOX_MODE=1` (sementara): simulasi bayar dan supplier tiruan di server demo. Jangan aktif bila supplier asli sudah terpasang, karena pesanan yang "dibayar" simulasi bisa memicu pembelian asli.
- `MAIL_TRANSPORT=dev-outbox` kini juga berlaku di production bila diset eksplisit (sementara, sebelum SMTP siap).
- Halaman pembayaran di HP: batas bayar satu baris, tombol salin VA tidak lagi keluar kotak (D-071).

## 2026-12-30 — Gambar per nominal, rapikan checkout HP

- CMS › SKU: unggah gambar khusus per nominal lengkap dengan hapus latar dan pratinjau; kosong = gambar grup (D-069).
- Halaman game: region satu baris yang bisa digeser; sampul, nama, dan rating sejajar tanpa ruang kosong di atasnya.
- Kode promo publik satu baris dengan tombol "+N lainnya".
- Cahaya putih logo QRIS lebih tipis dan lembut.
- Nominal dan metode bayar terpilih jauh lebih menonjol; kartu promo beranda di HP lebih pendek; halaman Pesanan di HP lebih ringkas, semua status terlihat (D-070).
- HP: isian yang sedang diketik otomatis digeser ke atas keyboard; bilah total disembunyikan selama mengetik.

## 2026-12-30 — Pengajuan refund & daftar harga

- Pembeli mengajukan refund di halaman pesanan dan memantau statusnya; member ke saldo, tamu ke rekening/e-wallet (D-068). Perlu migrasi `20261230110000_refund_request`.
- CMS › Pesanan › Refund: antrean, setujui, tolak dengan alasan, catat transfer dengan bukti; jumlah yang menunggu tampil di menu.
- Akun: tab Refund dan total refund; pesanan yang tidak dibayar kini berlabel kedaluwarsa, bukan gagal.
- Daftar harga: harga Common dan Reseller tampil untuk semua pengunjung dengan warna yang sama.

## 2026-12-30 — Pilihan font

- Perbaikan CMS: setelah Simpan, pilihan (mis. efek musiman) tampak kembali ke nilai lama padahal nilai baru tersimpan; kini langsung menampilkan nilai baru di semua form.
- CMS › Setelan toko: font tampilan Inter (bawaan), Plus Jakarta Sans, atau Lexend, lengkap dengan pratinjau; berlaku ke semua halaman setelah disimpan (D-067).

## 2026-12-30 — Ringkasan akun & pesanan

- Setiap kotak ringkasan bisa diklik: total belanja & pesanan selesai → pesanan berhasil, total hemat → pesanan yang memakai promo/poin (jumlah hemat tampil per baris), total isi saldo → riwayat isi saldo.
- Akun: total belanja dan total hemat. Pesanan: total belanja, total isi saldo, pesanan selesai, dan tab status dengan jumlahnya (menggantikan pilihan status di filter). Belanja dan hemat hanya dari pesanan berhasil; hemat = kode promo + poin.
- Foto profil bawaan (huruf pertama nama) dan angka peringkat Terlaris tepat di tengah; tombol salin di nomor invoice.

## 2026-12-30 — Panduan gambar CMS, tanda langkah, menu header

- Tombol "i" pada unggahan gambar CMS berisi ukuran terbaik, tempat tampil, posisi objek, dan sketsa area aman; ukuran terbaik juga tertulis di bawah tombol pilih file. Bantuan beberapa field lain dilengkapi (D-066).
- Langkah checkout memakai satu tanda centang: hijau = lengkap, ungu = sedang diisi, abu = belum.
- Di HP ringkasan pesanan terbuka sendiri (sekali) bila semua isian terisi termasuk kode promo dan WhatsApp. Langkah wajib lengkap: tombol Beli menyala dengan keterangan "Semua sudah lengkap".
- Kartu "Pakai poin" cukup satu angka; tanda minus pada potongan poin dikembalikan (salah paham feedback sebelumnya).
- Menu bahasa dan tema: hover mengintip, klik pertama mengunci tetap terbuka, klik kedua menutup.
- Bintang rating dan ulasan berwarna emas di semua halaman; angka item dan poin di halaman pesanan selesai sejajar.

## 2026-12-30 — Kartu promo bergambar

- Kartu promo di beranda berisi detail di kiri dan gambar 70% di kanan yang memudar ke warna kartu, nilai merah, sisa stok (D-065).
- CMS promo: unggah/hapus gambar kartu dan pilihan "Tampilkan sisa stok" (default ya), "Tampilkan hitung mundur" (default tidak). Perlu migrasi `20261230090000_promo_card` dan `20261230100000_promo_countdown`.
- Gambar banner beranda lebih terang (gelap hanya di sisi teks); garis segitiga lebih tipis.
- Terlaris bulan ini tidak berjalan lagi: 4 game, 2 baris di HP.

## 2026-12-30 — Gambar nominal per game

- Game yang tidak memakai diamond punya gambar sendiri: VP, UC, CP, Token, kristal, Robux, saldo, pulsa, voucher (D-064). Bisa diganti di CMS.

## 2026-12-30 — Feedback klien: urutan katalog, notifikasi, tampilan HP

- Game urut abjad; nominal urut dari harga termurah (D-062).
- Notifikasi akun tampil 3 dulu, sisanya lewat "Tampilkan lebih banyak".
- Hitung mundur promo lebih kecil; potongan poin tanpa tanda minus.
- Metode bayar dua baris agar tidak bertumpuk di HP; judul langkah checkout lebih kecil di HP.
- Varian region satu game jadi satu kartu; region dipilih di halaman game (D-063).
- Tekstur kotak di banner dan sampul menjadi segitiga.
- Perbaikan: mahkota harga Reseller di daftar harga tidak pernah muncul karena masih membandingkan dengan nama level lama.

## 2026-12-30 — Logo Maple, tombol gradasi, gambar diamond

- Logo di header, footer, dan login CMS; favicon dan ikon layar utama iPhone.
- Semua tombol, tab, dan pilihan aktif berwarna ungu memakai gradasi merek yang sama, di toko dan CMS (D-061).
- Kartu nominal bergambar diamond sesuai jumlah; bingkai ungu di semua kartu, lebih tebal dan berlampu untuk yang bertag.

## 2026-12-30 — Feedback klien: warna, kartu nominal, pembayaran

- Ikon toko satu pola ungu dan lebih kecil; status hijau/merah (D-060).
- Checkout: pop up "pilihan berhasil" dihapus; gulir otomatis tetap ada.
- Nominal sampai 4 kolom; tag di kiri pada garis atas bingkai; pita bonus emas dihapus; nama item seperti Weekly Pass tidak lagi sebesar angka nominal.
- Harga, persen diskon, dan harga coret punya posisi tetap, jadi harga sejajar di semua kartu, dengan atau tanpa promo.
- Cahaya berjalan di bingkai kartu bertag, warnanya mengikuti tag. Diam bila perangkat memilih kurangi gerakan.
- Metode bayar menampilkan cashback poin dan harga coret; tamu melihat ajakan masuk.
- Pita logo pembayaran di footer selebar isi halaman, tanpa judul; logo transparan, dan hanya logo hitam yang diberi tepi putih di tema gelap.

## 2026-12-30 — Mode gelap hitam & halaman transaksi berhasil

- Mode gelap memakai hitam netral di toko, CMS, dan email; ungu hanya aksen (D-059).
- Halaman transaksi berhasil: jumlah item dan poin dalam dua kotak sejajar, tombol Beli lagi selebar kartu, kotak ulasan terpisah dari kartu.

## 2026-12-30 — Label nominal panjang jadi teks berjalan

- Label di kartu nominal tidak lagi keluar dari kartu. Teks yang tidak muat (mis. "Paling hemat bulan ini") berjalan; yang muat tetap diam.
- Mode kurangi gerakan: teks diam dan dipotong dengan elipsis.

## 2026-12-30 — Supplier JosJis Topup dan Lapakgaming

- Adapter `LAPAKGAMING` memakai kode produk situs lama (D-058). Belum diuji ke server Lapakgaming.
- Adapter `JOSJIS`: pesan, cek status, webhook bertanda tangan, sinkron harga dan saldo (D-057). Belum diuji ke server JosJis karena API key belum ada.
- Percobaan ulang tetap jalan walau SKU hanya punya satu supplier (sebelumnya langsung gagal).
- "Proses ulang" dan "Ganti supplier" mengecek status dulu, jadi pesanan yang masih diproses tidak terbeli dua kali.
- Sinkron harga tidak berhenti bila satu supplier bermasalah; CMS menampilkan kegagalannya.
- Cek nickname memakai supplier cadangan bila supplier utama tidak mendukung.
- Tes: unit 281/281, integrasi 78/79 (sisa 1 kegagalan lama: trigger append-only). Tes rekonsiliasi/fraud tidak lagi bergantung pada urutan berkas.

## 2026-12-28 — Keputusan klien: level, akun internal, game login, batas beli

- Level harga menjadi Common dan Reseller (D-053). Migrasi `20261228090000_common_reseller` + `20261228090100_client_decisions`. Setelah migrasi, server dev harus dinyalakan ulang.
- Akun internal tidak dihitung omzet, laba, dashboard, dan beranda (D-054).
- Game login: pembeli mendapat tombol WhatsApp setelah membayar, pesanan masuk antrean manual (D-055).
- Batas beli mingguan per SKU, per akun dan per ID game; SKU promo boleh dijual di bawah modal (D-056).
- CMS Pengguna menampilkan total poin seluruh pengguna.
- Impor pesanan memakai kelompok lebih kecil dan batas waktu 60 detik; impor yang terhenti bisa dilanjutkan. Akun internal tanpa email mendapat alamat pengganti.
- Gladi penuh: 1.987 akun dan 115.976 pesanan cocok dengan dump, 35.088 di antaranya internal.
- Tes KPI dashboard kini mandiri (sebelumnya bergantung pada data contoh dev). Unit lulus semua; integrasi 75/76 (sisa 1 kegagalan lama: trigger append-only). E2E desktop: tes harga dan PIN saldo diperbarui dan lulus; sisa kegagalan terbanyak adalah kontras dan label kotak pencarian header, ditambah tiga tes dengan teks halaman yang sudah usang (`/about`, `/promo`, produk versi Inggris).

## 2026-12-28 — Skrip migrasi MapleCGG

- `npm run migrate:maplecgg`: katalog, pengguna + saldo + poin, dan riwayat pesanan langsung dari dump SQL (D-050). Bawaan hanya membaca; `--apply` untuk menulis; aman diulang.
- Akun lama 5 dan 20 beserta pesanannya dikecualikan (OI-23).
- Riwayat akun menampilkan nama game dan produk saat dibeli, bukan nama terkini.
- Gladi penuh di skema terpisah: 1.985 akun dan 80.888 pesanan cocok dengan dump, pengulangan tidak menggandakan.
- Tes: unit 243/243; integrasi 68/70 (2 kegagalan lama yang sama). E2E tidak dijalankan ulang.

## 2026-12-27 — Persiapan migrasi MapleCGG: tier & password lama

- Tier harga menjadi Publik, Member, Silver, Gold, Pro (D-049): DB, harga SKU, CMS, promo, halaman harga, API reseller. Migrasi `20261227120000_legacy_tiers` + `20261227120100_legacy_tiers_backfill` (RESELLER → PRO; harga awal Silver/Gold = Member).
- Password lama (bcrypt) bisa dipakai masuk, lalu di-hash ulang otomatis (D-051). Importer menerima kolom opsional `password_hash`.
- Layar saran `/auth/secure` setelah masuk: pasang 2FA dan PIN, bisa dilewati (D-052).
- Tes E2E akun disesuaikan: nomor WA unik per akun, status 2FA dibaca dari barisnya, batas waktu lebih longgar.
- Hasil tes: unit 230/230; integrasi 64/66 (2 kegagalan lama: trigger append-only, KPI dashboard); E2E auth/akun/checkout/CMS 55/60 setelah tes yang gagal diulang dengan 2 worker. Lima sisanya masalah lama: kontras & label kotak pencarian header, marquee panel login, status username tertutup pesan error saat daftar.

## 2026-12-26 — Feedback klien R11–R12

- Keamanan data: nomor telepon terenkripsi di database (D-039), migrasi `20261227090000_pii_encryption` + `npm run db:encrypt-pii`.
- Pencarian jadi pop up di tengah layar (latar buram, saran game bergantian, kata kunci, pintasan; Ctrl/⌘+K atau "/").
- Kartu terlaris & kode promo di pita berjalan kembali bisa diklik (salinan marquee tidak lagi `inert`).
- Total checkout menampilkan harga asli dicoret + "Hemat Rp…" bila ada potongan (ringkasan, bar HP, pop up konfirmasi); daftar harga memberi ikon mahkota pada harga member yang lebih murah.
- Halaman promo: kartu tiket bergambar sampul game, nominal besar, sisa kuota, hitung mundur, CTA.
- Login: banner HP dengan sampul game bergantian & warna aksen berganti; desktop: game populer berjalan + balon chat ajakan top up dengan kalimat bergantian.
- Responsif: meta header game di HP, tombol nominal isi saldo 4 kolom / 2×2, tab akun menggeser tab aktif ke tengah.
- R11: salju hanya di bingkai (lebih sedikit, tumpukan bisa jatuh), promo ringkas, toast tanpa "Next", jeda 1,5 dtk, angka 0 di depan nomor dibuang, bayar ulang order kedaluwarsa, tooltip & alignment status, filter pesanan ringkas, tag terlaris vs bonus, sampul gradasi per game, transaksi terbaru bertumpuk.
- Tes: unit 222/222; E2E belum dijalankan ulang.

## 2026-12-20 — Batch 12A / feedback klien tahap 1

- Checkout: biaya metode tampil sebelum nominal dipilih (`feeRuleText`: "Biaya 0,7%", "Biaya Rp 4.000"); Kontak = **Email wajib** + **WhatsApp opsional** dengan pemilih kode negara (+62 default), terisi otomatis untuk pengguna login; pop up konfirmasi menampilkan Email.
- Server: `POST /api/orders` mewajibkan email, `whatsapp` opsional (E.164); rate limit/promo per email bila nomor kosong; cek fraud tidak mencocokkan nomor kosong. `/api/track` menerima 4 digit akhir WA **atau** email pesanan.
- Menu profil ringkas (Akun saya · Pesanan saya · Isi saldo · Pengaturan · Keluar).
- CMS: login pertama tanpa 2FA → `/cms/setup-2fa` langsung menampilkan QR, kunci manual (+ Salin), tautan `otpauth://`, verifikasi kode, kode cadangan (Salin/Unduh). Toolbar ListPage baru: chip filter aktif di kotak cari, menu Filter & Kelompokkan, pager di atas, aksi massal hanya bila ada baris.
- Tes: unit 144/144, integrasi 59/61 (2 kegagalan lama di `dashboard-reports-fraud`), E2E terdampak diperbarui (email di payload/form, alur 2FA, menu ringkas).

## 2026-12-20 — Batch 11 / hardening & launch readiness

- Keamanan (`next.config.ts`, `server/orders/rate-limit.ts`, `api/{orders,search,orders/[invoice]/review}/route.ts`): header keamanan (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS kondisional HTTPS), rate limit order IP + WA PRD §7.8 (`10/10 mnt`), rate limit `/api/search` (`60/mnt`) & `/review` (`20/jam`), serta verifikasi IDOR/webhook.
- SEO & Aksesibilitas (`lib/seo.ts`, `app/{sitemap,robots}.ts`, `proxy.ts`, `[locale]/layout.tsx`, `topup/[slug]`, `games`, `promo`, `track`, `page/[slug]`, `(store)/layout.tsx`): `/sitemap.xml` dinamis + `/robots.txt` dikecualikan di `proxy.ts`, OpenGraph + `canonical` + `hreflang` (`id`/`en`/`x-default`), dan skip-to-content keyboard link menuju `#main-content`.
- Keandalan & Dokumentasi (`scripts/{db-backup-restore,load-test-orders}.mjs`, `core_docs/15_LAUNCH_AND_RUNBOOK.md`): `npm run db:verify-backup` (checksum SHA-256 + restore terisolasi `rd_restore_verify`), `npm run test:load` (`60` order paralel + burst idempotensi → `524 order/mnt`, `0` error/duplikasi), runbook insiden, dan checklist rilis + open item legal.
- Tes: unit 140/140 (`batch11.test.ts`), integrasi 61/61, Playwright `hardening.spec.ts` 8/8 (desktop & mobile + CSP + SEO + IDOR + WCAG).

## 2026-12-20 — Batch 10 / dashboard, laporan, rekonsiliasi & antifraud

- Migrasi `20261220120000_dashboard_reports_recon_fraud`: enum `BlacklistKind`; model `BlacklistEntry`, `ReconciliationRun`; relasi pada `CmsUser`; seed 6 order historis `SUCCESS` & 2 ulasan nyata + setting `fraud.newAccountThreshold` (`1000000`) & `home.trustMinTransactions` (`5`).
- Antifraud & Blacklist (`server/fraud/check.ts`, `server/orders/{create,webhook}.ts`, `server/cms/blacklist.ts`, `server/policy.ts`): izin `fraud.manage` untuk `OWNER`/`OPS`, penolakan checkout `403 BLOCKED` untuk `PHONE`/`EMAIL`/`GAME_ID`/`IP`, penahanan otomatis order besar akun baru ke `ON_HOLD` + `AdminAlert` `FRAUD_REVIEW`, tombol CMS **Lepas tahanan**, serta CRUD **Pelanggan › Daftar hitam** + CSV `/api/cms/export/blacklist`.
- Dashboard CMS (`/cms/dashboard`, `server/cms/dashboard.ts`): 4 kartu KPI harian (% delta vs kemarin), grafik garis SVG ganda 30 hari vs 30 hari sebelumnya, Top 10 **Perlu tindakan**, kartu **Saldo supplier** + threshold bar & alert aktif.
- Laporan & Rekonsiliasi (`/cms/reports/*`, `/cms/payments/reconciliation`, `server/cms/{reports,reconciliation}.ts`): 5 tab laporan (Penjualan, Laba per SKU, Metode Bayar, Supplier, Antrean Manual & SLA) + ekspor CSV formula-safe (`/api/cms/export/report-*`), serta Wizard Rekonsiliasi 3 langkah membandingkan Gateway ↔ Order ↔ Supplier dengan persetujuan `ReconciliationRun` + audit log.
- Audit Viewer & HOME-07 (`server/audit-log.ts`, `/cms/settings/audit/[id]`, `server/catalog/storefront.ts`): filter entity/action/tanggal + ekspor CSV, detail JSON `Snapshot sebelum`/`sesudah`, dan kalkulasi real-time blok `Fakta Rusydani Diamond` di beranda (`HOME-07`) dari DB yang sembunyi otomatis bila transaksi sukses di bawah ambang.
- Tes: unit 138/138 (`batch10.test.ts`), integrasi 61/61 (`dashboard-reports-fraud.test.ts` 4 tes), Playwright Batch 10 4/4 desktop & mobile + axe/overflow (`dashboard-reports-recon-fraud.spec.ts`), screenshot `design/screenshots/10-*.png`.

## 2026-12-20 — Batch 09 / notifikasi, lacak, ulasan

- Migrasi `20261220000000_notifications_track_reviews`: enum `NotificationChannel`, `NotificationStatus`; model `NotificationTemplate`, `NotificationLog`, `Review` (unique `orderId`, `CHECK rating 1..5`); seed 17 template bilingual PRD §6.9.
- Notifikasi multi-kanal (`server/notifications/{service,templates,whatsapp,order-events}.ts`): event `ORDER_CREATED`, `PAYMENT_RECEIVED`, `ORDER_SUCCESS`, `ORDER_FAILED`, `MANUAL_UPDATE`, `PAYMENT_REMINDER`, `WALLET_MOVEMENT` lewat `OutboxJob` (`dispatchDueOutboxJobs()` memprioritaskan fulfillment sebelum `notify`), cron `payment-reminder` (`*/5 * * * *` di `/api/internal/jobs` & `@rd/worker`), Email (`dev-outbox`/`smtp`), WhatsApp adapter jujur `NOT_CONFIGURED` bila `WA_PROVIDER_URL` belum diset (OI-03), dan inbox in-app + "Tandai semua dibaca" di `/[locale]/account`.
- Lacak pesanan (`/[locale]/track`, `POST /api/track`): validasi invoice + 4 digit akhir WA, rate limit 10/jam/IP (`429 RATE_LIMITED`), galat seragam `404 NOT_FOUND` tanpa membocorkan eksistensi invoice, tautan dari header desktop & footer.
- Ulasan & SEO (`server/reviews/service.ts`, `lib/reviews.ts`, `POST /api/orders/[invoice]/review`): ulasan pada order `SUCCESS` (maks 1/order, `comment <= 300`, masker `maskReviewerName()`), badge rating & tab "Ulasan" pada `/[locale]/topup/[slug]`, serta JSON-LD schema.org `Product` + `AggregateRating` saat `count > 0`.
- Akun & CMS: filter status/game/tanggal di `/[locale]/account/orders`, CMS **Konten › Template notifikasi** (`/cms/content/notifications`) dengan tombol **Uji kirim**, serta CMS **Ulasan** (`/cms/reviews`) untuk sembunyikan/tampilkan & balas ulasan + CSV & audit (`content.manage`).
- Tes: unit 135/135 (`notifications-reviews.test.ts`), integrasi 57/57 (`notifications-reviews.test.ts`), E2E 201 passed + 1 skipped by design (`notifications-track-reviews.spec.ts` + seluruh suite `PW_WORKERS=1`). Screenshot `design/screenshots/09-*.png`.

## 2026-12-19 — Batch 08 / promo, flash sale, pencarian & konten

- Migrasi `20261219220000_promo_flash_content`: enum `PromoType`, `PromoRedemptionStatus`; model `PromoCode`, `PromoRedemption`, `FlashSale`, `CmsPage`, `Faq`, `Announcement`, `SearchAlias`; kolom `Order.{promoCodeId,flashSaleId,flashSaleReleased}` & constraint `CHECK`.
- Promo & Flash Sale (`server/promo/{promo,flash-sale}.ts`, `POST /api/promo/check`): validasi aturan PRD §7.7 (`PERCENT`/`FLAT`, `maxDiscount`, `minSubtotal`, `quotaTotal`, `quotaPerUser`, jadwal, cakupan game/kategori/SKU/metode/tier, `newUserOnly`, kombinasi flash sale), lock kuota atomik, serta pelepasan kuota idempoten saat `EXPIRED`/`REFUNDED`.
- Pencarian & Storefront (`server/catalog/search.ts`, `GET /api/search`): dropdown pencarian instan 200ms + toleransi salah ketik & alias, strip Flash Sale (`H3`/`H4`) & harga coret item, langkah promo live di checkout, `/promo`, `/games`, `/search`, `/help`, `/page/[slug]`, `/about`, `/terms`, `/privacy`, `/faq`, `/contact`.
- CMS: modul **Promosi** (Kode promo, Wizard Flash sale 3 langkah, Pengumuman, Banner), modul **Konten** (Halaman, FAQ, Teks SEO/footer/CS), dan **Katalog › Alias pencarian** beserta CSV & log audit.
- Tes: unit 130/130 (`promo-flash.test.ts`), integrasi 54/54 (`promo-flash.test.ts` 5 tes termasuk konkurensi 10 checkout promo / 8 flash sale & RBAC), E2E 197 passed + 1 skipped by design (`PW_WORKERS=1`). Screenshot `design/screenshots/08-*.png`.

## 2026-12-19 — Batch 07 / saldo, poin, tier, reseller & aset static/img

- Migrasi `20261219160000_wallet_points_reseller`: `PaymentGroup.BALANCE`, `WalletAccount`, `WalletEntry`, `WalletTopup`, `WalletAdjustRequest`, `PointEntry`, `ResellerApplication`, `Category.pointRateBp`, `User.pointBalance`, `Order.pointsDiscount`, serta constraint CHECK non-negatif & trigger append-only `rd_reject_mutation()`.
- Aset `static/img/`: 10 sampul game dan 3 banner disalin ke `.data/media/{games,banners}` lewat `seed-dev.ts`, plus scrim gelap `bg-[var(--overlay)]` pada `HeroBanner`.
- Dompet, refund & poin (`server/{wallet,points,reseller,settings}/*`): top-up gateway + webhook `TOP-*`, bayar atomik dengan `Saldo Rusydani` (`FOR UPDATE`), auto-refund order `FAILED` akun terdaftar + refund CMS (`csRefundThreshold`), penyesuaian saldo 2 tahap (OPS/FINANCE → OWNER), earn poin `SUCCESS`, redeem maks 50% subtotal, kedaluwarsa poin FIFO (`expire-points` `0 2 * * *`).
- Tier & Reseller: default pendaftar `MEMBER`, checkout mengambil `tier` aktual dari DB, upgrade mode `FEE` (saldo/gateway) & `MANUAL` (review CMS).
- Storefront & CMS: `/account/{balance,points,reseller,orders}` live data + CSV, checkout poin + `BALANCE`, `<Toast>` tanpa list-role violation, modul CMS **Pelanggan**, **Penyesuaian saldo**, **Pengajuan reseller**, & **Pengaturan toko**.
- Tes: unit 127/127, integrasi 49/49 (`wallet-points.test.ts` 7 test termasuk konkurensi double-spend, FIFO, trigger, RBAC), E2E 191 passed + 1 skipped by design (`PW_WORKERS=1`). Screenshot `design/screenshots/07-*.png`.

## 2026-12-19 — Batch 06 / fulfillment & antrean manual (sandbox)

- Migrasi `20261219120000_fulfillment_manual`: enum `FulfillmentStatus`, `ManualTaskStatus`, `AlertSeverity`; `Sku.manualSlaMinutes`; model `Fulfillment`, `ManualTask`, `CostChangeLog`, `AdminAlert`.
- Adapter `SupplierAdapter` & `SANDBOX_FAKE` (`server/fulfillment/*`): 5 skenario deterministik (`SUCCESS`, `999001` PENDING, `999002` TEMPORARY retry, `999003` INVALID_TARGET, `999004` BALANCE fallback, `999005` FINAL) + verifikasi callback HMAC-SHA256 `x-sandbox-signature`.
- Mesin fulfillment (`engine.ts`, `sync.ts`): `fulfillOrder()` idempoten (`FOR UPDATE`, panggilan eksternal di luar transaksi DB), retry backoff `30s/2m/10m`, fallback supplier cadangan saat `BALANCE`, `processSupplierCallback()`, `checkFulfillmentById()` (`2/5/15/30m` + alert timeout), `syncAllSupplierPrices()` (`CostChangeLog`, markup ulang, `LOSS_GUARD`, `AdminAlert` saldo rendah).
- API & Worker: `/api/webhooks/supplier/[sp]`, `/api/orders/[invoice]/simulate-fulfill` (non-prod), delayed dispatch pada `simulate-pay` (1,2 dtk agar UI menampilkan `PAID` terlebih dahulu, D-030), jadwal worker `dispatch-outbox` (`* * * * *`) dan `sync-prices` (`*/30 * * * *`).
- CMS: Kanban antrean manual (`/cms/orders/manual` dengan indikator SLA `peach` & bukti wajib), aksi `/cms/orders/[id]` (`Proses ulang`, `Ganti supplier`, `Tandai sukses manual` wajib bukti, bulk retry, tab Pengiriman, RBAC CS vs OPS), modul Supplier (`/cms/suppliers`, `/cms/suppliers/mappings`, alert resolusi, CSV, audit).
- Storefront `/[locale]/order/[invoice]?t=`: P7 (`open-mid`, draw check, count-up, `SuccessBurst` mati di `reducedMotion`, copy serial, bukti manual), P8 (peach cross + `shake-x` + `Hubungi CS`), PAY-09 (posisi antrean `#N`, SLA, linimasa), simulator callback non-prod.
- Tes: unit 123/123, integrasi 42/42 (`fulfillment.test.ts` 7 test), E2E 183 passed + 1 skipped by design (`fulfillment.spec.ts` 14 kasus desktop & mobile + axe). Screenshot `design/screenshots/06-*.png`.

## 2026-12-19 — Batch 05 / order engine + payment (sandbox)

- Migrasi `20261218170000_orders_payment`: `Order`, `OrderLine`, `Payment`, `OrderEvent` (trigger append-only `order_event_no_update_delete` & `order_event_no_truncate`), `WebhookEvent`, `OutboxJob`.
- Order engine (`server/orders/*`, `lib/orders/rules.ts`): token publik deterministik `deriveOrderToken(idempotencyKey)` + `publicTokenHash` (`timingSafeEqual`, D-028), state machine `transitionOrder()` (`FOR UPDATE` + `ALLOWED_TRANSITIONS` + `OrderEvent` + `OutboxJob`), `createOrder()` (idempoten, server-side `quoteMethod`, `409 PRICE_CHANGED`, charge gateway di luar transaksi DB), Turnstile opsional (D-029).
- Adapter `PaymentGateway` & `SANDBOX_FAKE` (HMAC-SHA256 webhook verification, non-production only), webhook idempoten `WebhookEvent` (`ON_HOLD` saat nominal dibayar berbeda), job `expireDueOrders()` & `reconcilePendingPayments()`, worker `pg-boss` (`apps/worker/src/index.ts`, `@rd/worker`) + `/api/internal/jobs`.
- Storefront `/[locale]/order/[invoice]?t=` (`OrderView`): QR SVG + corner pulse (`qrcode`), VA monospace + salin + akordeon m-Banking/ATM, e-wallet deeplink, kode retail, countdown & stepper (P1–P6), SSE (`/api/orders/[invoice]/stream`) + fallback polling 5 dtk, simulator non-prod (`simulate-pay`).
- CMS: **Metode pembayaran** (`/cms/payments/methods` CRUD + bulk + CSV + audit `PaymentMethod`) dan **Pesanan** (`/cms/orders`, `/cms/orders/action`, `/cms/orders/[id]` Odoo-style status bar & tab Ringkasan/Pembayaran/Linimasa, masking WA `maskPhone`, CSV).
- Perbaikan saat verifikasi: kontras `text-ash` → `text-fog` di panel QRIS (axe WCAG 2 AA), E2E VA memakai kode `VA_BCA`, `RecordHistory`/`recordHistory` mendukung `PaymentMethod` → `suppliers.manage`.
- Tes: unit 118/118, integrasi 35/35 (`orders.test.ts` 7 baru), E2E 169/169 (+1 dilewati by design, `PW_WORKERS=1`). Screenshot `design/screenshots/05-*.png` (11 layar).

## 2026-12-16 — Batch 04 / auth & akun pengguna

- Better Auth 1.7.30: daftar email + password dengan verifikasi OTP, masuk password / OTP email, lupa password, Google bila dikonfigurasi, 2FA TOTP + kode cadangan, sesi + cabut. Rate limit auth per IP & per email. Email dev ke kotak surat lokal `/id/dev/mail`, production SMTP (D-024). Migrasi `auth_init`.
- Halaman `/auth/*` (masuk, daftar, verifikasi, lupa, reset, 2FA) id/en; `?next=` aman. Header: tombol Masuk → menu akun.
- `/account` dari sesi (DEMO D-022 dihapus): ringkasan jujur, ID game nyata (maks 20, urungkan), profil, ganti password, sesi aktif, 2FA aktif/nonaktif; PIN "belum tersedia" (OI-14).
- CMS: login asli + 2FA wajib + sesi 12 jam, ditolak bila tidak diundang/nonaktif (D-025, menggantikan D-019). Pengaturan › Pengguna CMS (Owner): undang via email, peran, aktif, guard diri sendiri & Owner terakhir, audit. Seed: 5 akun CMS demo dengan password + TOTP diketahui (D-026).
- Checkout pengguna login: WA/email terisi, pilih ID tersimpan, `?id=` dari akun, "Simpan ID ini" opt-in (D-027).
- Perbaikan: `?next=` layout akun (header `x-rd-path`), dialog 2FA batal (guard `onClose` Dialog), terlempar ke halaman masuk setelah rotasi token (`cookies()`), nama tombol menu akun (axe), build gagal tanpa `BETTER_AUTH_SECRET` (fase build dikecualikan).
- Tes: unit 112/112, integrasi 28/28 (auth 11 baru), E2E 155/155 (+1 dilewati by design). Screenshot `design/screenshots/04-*`.

## 2026-12-13 — Batch 03 / halaman produk & checkout UI

- Rute `/[locale]/topup/[slug]`: header produk (C1), 5 langkah (C2), form akun dinamis + cek ID sandbox (C3–C5), grid nominal (C6/C7), metode bayar akordeon dengan total per opsi + "Termurah" + batas min/maks (C10/C11), promo (jujur belum tersedia), kontak WA/email.
- Ringkasan sticky dengan total rolling (C8/C9), daftar langkah belum lengkap (C13), tombol Beli (C12), bar + sheet mobile (C14/C15), dialog konfirmasi + S&K (C16), Bayar → `POST /api/orders` 501 jujur (C17). Tab info + 6 game terkait.
- DB: model `PaymentMethod` + migrasi `payment_methods` (CHECK constraint), seed 11 metode DEMO (D-023). API `POST /api/account-check` (rate limit, cache, timeout; SANDBOX_FAKE mati di production).
- Perbaikan: teardown integrasi mengembalikan `search_path`; kontras teks kecil ash → fog; E2E `workers` 4 (antrean PGlite).
- Tes: unit 100/100, integrasi 17/17, E2E 147/147 (+1 dilewati by design) termasuk axe + reduced motion checkout. Screenshot `design/screenshots/03-topup-*`.

## 2026-12-13 — Halaman akun & admin HTML menyatu dengan toko (di luar batch)

- `design/akun/index.html` (sebelumnya `preview-akun`): dashboard akun satu file (data DEMO sama dengan 01A), 6 halaman via hash route, interaksi filter/isi saldo/hapus+urungkan/2FA/PIN/sesi, responsif.
- `design/mockup.html`: setelah Masuk, tombol header jadi avatar + nama dengan dropdown profil (Akun saya, Pesanan, Saldo, Poin, ID game, Pengaturan, Keluar) → `akun/#…`; status masuk diingat antarhalaman (`localStorage`).
- Halaman akun: dropdown yang sama + Kembali ke toko, logo/cari ke toko, tanpa status masuk → ke form masuk toko lalu lanjut ke akun; Top up ID tersimpan → checkout game di toko dengan ID terisi.
- Bar "MOCKUP — pilih layar" disembunyikan (header menempel di atas); tampil lagi untuk demo internal dengan `?mockup` di URL.
- `design/admin/index.html` → `/admin/`: halaman masuk admin (DEMO) → layar CMS mockup dengan URL tetap `/admin/`; header CMS dapat **Lihat toko** + **Keluar**; `/#cms` tanpa status admin → halaman masuk admin.
- Dicek Playwright desktop 1366 + iPhone 13 dengan susunan folder VPS (`site/index.html`, `site/akun/`, `site/admin/`): alur masuk → akun → toko → top up → keluar, dan masuk admin → CMS → refresh → lihat toko → keluar, lulus tanpa error konsol.

## 2026-12-12 — Batch 02 / katalog + CMS shell

- DB: `prisma dev` lokal (D-016); migrasi `catalog_init` + `audit_append_only` (trigger tolak UPDATE/DELETE/TRUNCATE); seed DEMO `npm run db:seed:dev`.
- CMS gaya roc_tax: shell (navbar, sidebar lipat, drawer mobile, palet Ctrl K), ListPage (cari, facet, grup + subtotal, aksi massal, ekspor CSV), FormPage (baca/edit, tab, pager, riwayat), Wizard, Combobox, FormField + bantuan ⓘ, CodeLabel.
- CRUD Kategori, Game (bilingual + upload gambar, D-017), Skema input akun, Grup SKU, SKU (harga per tier manual/markup + pembulatan + guard rugi, D-015), Banner (jadwal WIB), log audit.
- Izin server per peran (09 §5) + audit di transaksi yang sama; login CMS sementara via sesi dev (D-019).
- Beranda toko dari DB (`force-dynamic`, D-018); flash sale & lanjutkan top up disembunyikan sampai ada data nyata.
- Perbaikan: tombol Lanjut terakhir wizard ikut submit (butuh `key`), field teks opsional yang absen dianggap `required`, akses FS storage men-trace seluruh proyek di build, facet puluhan opsi → select (D-021), data uji E2E bocor ke beranda → teardown mengarsipkan.
- Infra: CI dengan Postgres 17 + migrate + seed + tes integrasi; `.gitattributes` (LF); `.env.example` diperbarui.
- Tes: unit 48/48, integrasi 17/17 (schema `rd_test`, D-020), E2E 86/86 termasuk axe 4 halaman CMS.

## 2026-12-12 — Batch 01A / pratinjau dashboard akun (DEMO)

- `/account` + orders, balance, points, game-ids, settings dari `fixtures/account.ts` berlabel DEMO (D-022); production 404 kecuali build dengan `RD_ACCOUNT_PREVIEW=1`.
- Keamanan: dialog 2FA TOTP (QR contoh + kunci + kode 6 digit), PIN transaksi (tolak PIN lemah & konfirmasi beda, `lib/pin.ts`, OI-14), sesi aktif, hapus akun.
- Hapus ID tersimpan dengan animasi A3 + toast "Urungkan" (Toast kini mendukung aksi). Tanggal WIB `formatDateWib`/`formatDateTimeShortWib`.
- Tes: unit 56/56, E2E akun 30/30 (1440 + 390, axe, reduced motion). Screenshot di `design/screenshots/account-preview/`.

## 2026-12-11 — Batch 01 / design system & storefront shell

- Token literal dari `design/tokens.css` → `globals.css` + `@theme inline`; keyframes 08 di `motion.css`; Lexend variable + JetBrains Mono self-host.
- Komponen UI: Button (4 varian + danger-solid, loading C17, ready C12), TextField (checking C3, error C5), SegmentedTabs (keyboard, H8), Tag, Dialog (native, C16), Toast (G6), Skeleton (G7), EmptyState, RollingNumber (C8), CountUp (H9), Countdown (H3), CodeBadge (P3).
- Store shell: header sticky (G1), footer, pemilih bahasa gaya mockup, transisi halaman (G2). Beranda dari fixture: banner carousel (H1/H2), lanjutkan top up, flash sale (H3/H4), terlaris, kategori + GameCard (H5–H8), angka kepercayaan (H9). `/dev/ui` non-production.
- Verifikasi: Lexend tanpa `tnum` → sel digit tetap (D-013). axe: harga coret ash → fog (D-014), nama tombol bahasa diawali teks terlihat (WCAG 2.5.3).
- Tes: unit 34/34 (format uang, i18n, guard), E2E 58/58 (beranda, tab, reduced motion, axe ×3 halaman, /dev/ui).

## 2026-12-11 — Batch 00 / bootstrap

- Monorepo npm (`apps/web` Next 16.5 + Tailwind 4, `apps/worker` stub), TS strict, ESLint 10 + Prettier, Prisma 7 (tanpa model), Vitest, Playwright, `compose.yaml` (loopback), `.env.example`, CI GitHub Actions.
- i18n `/id` `/en` dengan kamus bertipe; `/` → cookie `rd_locale` → Accept-Language → `id`; pemilih bahasa mempertahankan path & query.
- Perbaikan: `<html lang>` tidak ikut berganti saat pindah bahasa → root layout dipindah ke `app/[locale]/` (D-011), 404 global + 404 per bahasa, metadata per bahasa.
- Tes: unit 25/25, E2E 24/24 (desktop 1440 + mobile 390).

## 2026-12-11 — Setup DeepSeek

- Launcher `scripts/claude-deepseek.ps1` (Aria Router), model dikunci, auto-compact 160k, hook pengaman di `.claude/hooks/`, `design/tokens.css`, `core_docs/14_DEEPSEEK_PLAYBOOK.md`, `progress/CURRENT_TASK.template.md`.

## 2026-12-11 — Perencanaan

- Dokumen awal dibuat: `CLAUDE.md`, `core_docs/00–13`, `progress/`, `design/mockup.html`, `.claude/commands/`.
- Keputusan D-001 s.d. D-009 dicatat (termasuk font Lexend, palet, gaya CMS roc_tax).
