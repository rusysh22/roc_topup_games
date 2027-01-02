# 15 — Launch Readiness, Hardening & Incident Runbooks

Dokumen kesiapan rilis (**Batch 11**) untuk **Rusydani Diamond**, mencakup audit keamanan, ringkasan performa & SEO, checklist rilis produksi, runbook insiden operasional, prosedur backup/restore DB, serta daftar open item legal/bisnis pemilik.

---

## 1. Audit Keamanan (Security Hardening)

| Area | Status | Implementasi & Bukti |
|---|---|---|
| **CSP & HTTP Headers** | ✅ Diterapkan | `apps/web/next.config.ts` mengirim `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'self'`, `base-uri 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, dan `Strict-Transport-Security` saat URL `https://`. |
| **Cookies & Sesi Auth** | ✅ Diterapkan | `Better Auth` (`server/auth.ts`) memakai prefix `rd`, `HttpOnly`, `SameSite=Lax`, `Secure` di production (`NODE_ENV=production`), verifikasi OTP email, 2FA TOTP wajib seluruh peran CMS (`server/session.ts`), dan pencabutan sesi saat reset password. |
| **Rate Limit Publik** | ✅ Diterapkan | `POST /api/orders` (`checkOrderRateLimits()`: 10/10 mnt per IP & per WA, configurable via env), `POST /api/track` (10/jam per IP), `POST /api/account-check` (20/mnt per IP), `POST /api/promo/check` (30/mnt per IP), `GET /api/search` (60/mnt per IP), `POST /api/orders/[invoice]/review` (20/jam per IP), plus rate limit Better Auth. *Catatan produksi:* untuk deployment multi-instance horizontal, ganti store in-memory di `server/rate-limit.ts` ke Redis/Valkey atau enforce di reverse proxy / WAF Cloudflare. |
| **IDOR Protection** | ✅ Terverifikasi | Order publik (`/api/orders/[invoice]`, `/stream`, `/review`) mensyaratkan token acak 32-byte (`sha256` + `timingSafeEqual`) atau kepemilikan `userId` sesi; akun ID game (`/api/account/game-ids`), topup saldo, & reseller memeriksa `currentSession()` + `sameOrigin()`; seluruh CMS list/action/export memeriksa `assertCan(actor.role, permission)`. |
| **Webhook Integrity** | ✅ Terverifikasi | Gateway & supplier webhook (`/api/webhooks/payment/[gw]`, `/api/webhooks/supplier/[sp]`) memverifikasi signature HMAC dari `rawBody` (`arrayBuffer`) dan menjaga idempotensi via `WebhookEvent` unik (`gw`/`sp` + `eventId`). Endpoint internal `/api/internal/jobs` dikunci header `x-worker-secret` dengan `timingSafeEqual`. |
| **CSV Formula Injection** | ✅ Diterapkan | Seluruh ekspor CSV CMS & saldo akun melewati `toCsv()` (`lib/cms-url.ts`), menetralkan awalan `=`, `+`, `-`, `@`, `\t`, `\r` dengan prefiks `'`. |
| **Kunci & segel data keuangan** | ✅ Diterapkan | Trigger pada `Order`, `OrderLine`, `Payment`, `WalletTopup`, `WebhookEvent`, `SecurityEvent`, plus segel HMAC berantai yang diperiksa tiap hari (D-076). |
| **Riwayat serangan** | ✅ Diterapkan | CMS › Keamanan. Hanya mencakup aplikasi; VPS belum dipantau (D-077). |
| **Database Trigger** | ✅ Terapkan | Tabel `AuditLog`, `OrderEvent`, `WalletEntry`, `PointEntry` dilindungi trigger PostgreSQL `rd_reject_mutation()` yang menolak `UPDATE`, `DELETE`, dan `TRUNCATE` di tingkat DB. |

---

## 2. Performa, SEO & Aksesibilitas (PRD §9)

- **SEO**:
  - `apps/web/src/app/sitemap.ts` (dinamis seluruh rute utama `/id` & `/en`, produk game `ACTIVE`, halaman statis `CmsPage ACTIVE`, lengkap dengan tag `alternates.languages`).
  - `apps/web/src/app/robots.ts` (blok `/cms/`, `/account/`, `/auth/`, `/dev/`, `/api/`, mengarah ke `/sitemap.xml`).
  - `apps/web/src/proxy.ts` mengecualikan `sitemap.xml` dan `robots.txt` agar tidak teralihkan ke prefix locale.
  - Metadata `openGraph`, `twitter`, `canonical`, dan `hreflang` (`id`, `en`, `x-default`) aktif di root `[locale]/layout.tsx`, `topup/[slug]`, `games`, `promo`, `track`, dan `page/[slug]`.
  - JSON-LD `Product` & `AggregateRating` aktif di halaman produk `/topup/[slug]` saat ulasan > 0.
- **Performa**:
  - Font **Lexend Variable** & **JetBrains Mono** self-host lewat `@fontsource-variable/lexend` dan `@fontsource/jetbrains-mono` (nol request font pihak ketiga).
  - Media CMS (`/api/media/[...key]`) diset `cache-control: public, max-age=31536000, immutable` & dibatasi `<= 2 MB` saat unggah.
  - Halaman beranda & produk masih menggunakan `force-dynamic` sesuai D-018; jika trafik tinggi melebihi kapasitas DB tunggal, aktifkan caching/revalidasi selektif via CDN/edge atau tag `revalidatePath` di CMS (di luar scope MVP saat ini).
- **Aksesibilitas (WCAG 2.2 AA)**:
  - Skip-to-main link (`#main-content`) di `[locale]/(store)/layout.tsx`.
  - Global `:focus-visible` `2px solid #39ff7a` (`--volt`), elemen tabel horizontal memiliki `tabIndex={0}`, `reduced-motion` mematikan seluruh transisi >150ms dan animasi partikel sukses, serta diaudit otomatis `@axe-core/playwright` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`).

---

## 3. Backup & Restore Database

1. **Verifikasi otomatis lokal (npm script)**:
   - Jalankan `npm run db:verify-backup` (`scripts/db-backup-restore.mjs`): membuat snapshot konsisten tabel inti ke `backups/`, memverifikasi SHA-256 checksum, memulihkan tabel `Order` ke schema terisolasi `rd_restore_verify`, mencocokkan jumlah baris, lalu membersihkan kembali.
2. **Prosedur produksi (PostgreSQL 17+)**:
   ```bash
   # Backup harian terkompresi (cron 03:00 WIB)
   pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f "rd_$(date +%Y%m%d_%H%M).dump"

   # Restore ke database baru / pemulihan darurat
   pg_restore --clean --if-exists --no-owner --no-acl -d "$DATABASE_URL_TARGET" rd_YYYYMMDD_HHMM.dump
   npx prisma migrate deploy --config=prisma.config.ts
   ```
   Simpan hasil backup di object storage terenkripsi (S3/R2/GCS) di luar server DB, dengan uji restore bulanan ke instance staging.

---

## 4. Runbook Insiden Operasional

### A. Saldo Supplier Habis (`OUT_OF_BALANCE`)
- **Gejala**: `AdminAlert` `OUT_OF_BALANCE` aktif di CMS Dashboard / Supplier, atau SKU otomatis berpindah ke supplier cadangan / order `FAILED`.
- **Tindakan cepat**:
  1. Buka CMS **Supplier › Daftar supplier** (`/id/cms/suppliers`) untuk melihat supplier yang menyentuh batas minimum.
  2. Top up deposit langsung ke portal H2H supplier terkait.
  3. Klik **Sinkron harga** di CMS untuk menyegarkan kolom saldo & mereset guard rugi jika harga berubah.
  4. Resolve alert terkait, lalu buka **Pesanan › Perlu tindakan** (`/id/cms/orders/action`) dan jalankan **Proses ulang** (atau **Ganti supplier** ke cadangan aktif).

### B. Payment Gateway Down / Webhook Tertunda
- **Gejala**: Pembeli sudah transfer tetapi status order tetap `AWAITING_PAYMENT`, atau gateway mengembalikan error `502 GATEWAY_ERROR`.
- **Tindakan cepat**:
  1. Jika satu metode bayar (mis. QRIS/VA tertentu) gangguan, nonaktifkan sementara metodenya di **Pembayaran › Metode pembayaran** agar checkout tidak gagal.
  2. Untuk order yang sudah dibayar pembeli namun webhook belum masuk: jalankan job `reconcile-payment` (worker atau `POST /api/internal/jobs` dengan `{ "job": "reconcile-payment" }`), dan cek CSV settlement di **Pembayaran › Rekonsiliasi harian** (`/id/cms/payments/reconciliation`).

### C. Antrean Fulfillment (`OutboxJob`) Menumpuk / Worker Mati
- **Gejala**: Order bertahan di `PAID` atau `PROCESSING` lebih dari 2 menit.
- **Tindakan cepat**:
  1. Periksa proses worker `@rd/worker` (`apps/worker/src/index.ts`) & koneksi PostgreSQL (`pgboss` schema).
  2. Hidupkan ulang worker, atau paksa sweep darurat via `POST /api/internal/jobs` dengan header `x-worker-secret` dan body `{ "job": "dispatch-outbox" }`.

### D. Lonjakan Order Ditahan Fraud (`ON_HOLD` / `FRAUD_REVIEW`)
- **Gejala**: Banyak order masuk ke **Perlu tindakan** berstatus `Ditahan (verifikasi)`.
- **Tindakan cepat**:
  1. Verifikasi bukti transfer / kesesuaian akun pembeli lewat CMS Pesanan.
  2. Jika sah → klik **Lepas tahanan** pada detail order (`/id/cms/orders/[id]`).
  3. Jika terbukti penyalahgunaan → tambahkan WA/Email/ID/IP ke **Pelanggan › Daftar hitam** (`/id/cms/customers/blacklist/new`) lalu proses **Refund manual** jika diperlukan.

### E. Keutuhan data: "Ada perbedaan"
- **Gejala**: peringatan "Data keuangan tidak cocok dengan segelnya" di CMS › Keamanan.
- **Tindakan cepat**:
  1. Jangan perbaiki datanya dulu. Buka **Keamanan › Keutuhan data** dan catat baris yang dilaporkan.
  2. `Isi baris berubah`, `Baris dihapus`, `Rantai segel rusak`, atau `Segel terpotong`: ada yang mengubah database di luar aplikasi. Ganti kata sandi database, periksa siapa yang punya akses, lalu bandingkan dengan backup terakhir.
  3. `Status tanpa jejak`, `Lunas tanpa pembayaran`, atau angka saldo/poin tidak cocok: cocokkan pesanan itu dengan catatan gateway sebelum mengubah apa pun.
  4. Bila semua baris dilaporkan berubah sekaligus, periksa apakah `PII_ENCRYPTION_KEY` terganti.

### F. Lonjakan serangan dari satu IP
- **Gejala**: peringatan "Aktivitas mencurigakan dari …".
- **Tindakan cepat**:
  1. Buka **Keamanan › Riwayat serangan** dan saring IP itu. Lihat jenis dan sasarannya.
  2. **Blokir IP** di CMS hanya menolak pesanan. Untuk menutup akses sepenuhnya, blokir di Cloudflare atau firewall server.
  3. Bila banyak kegagalan masuk CMS, ganti kata sandi akun yang dituju dan periksa daftar **Login CMS terakhir**.

---

## 5. Checklist Rilis Produksi & Open Items Legal

### Checklist Teknis Sebelum Go-Live
- [ ] `NODE_ENV=production` aktif (mengunci mati `SANDBOX_FAKE`, `/simulate-pay`, dan `/dev/*`).
- [ ] `DATABASE_URL` menunjuk PostgreSQL produksi + `npm run db:deploy` selesai.
- [ ] `BETTER_AUTH_SECRET` acak ≥ 32 byte diisi; `BETTER_AUTH_URL` & `APP_URL` memakai `https://`.
- [ ] Adapter nyata **Payment Gateway (`OI-01`)**, **Supplier H2H (`OI-02`)**, **WhatsApp API (`OI-03`)**, dan **SMTP + Google OAuth (`OI-17`)** terpasang & teruji di staging.
- [ ] `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET` aktif untuk proteksi bot checkout (`OI-09`).
- [ ] Worker `@rd/worker` berjalan sebagai service terpisah (`npm run start -w @rd/worker`) dan cron backup DB aktif.
- [ ] Server dijalankan dari standalone build (`node .next/standalone/apps/web/server.js`) dengan `public/` & `.next/static/` disalin (`OI-12`) dan reverse proxy menimpa `x-forwarded-for`.
- [ ] `TRUSTED_PROXY_HOPS` diisi sesuai jumlah proxy di depan aplikasi (1 = Nginx/Caddy saja, 2 = Cloudflare + Nginx). Tanpa ini pengunjung bisa memalsukan IP dan menghindari batas percobaan.
- [ ] `PII_ENCRYPTION_KEY` diisi dan dicadangkan terpisah dari database: kunci ini membuka data pribadi sekaligus memeriksa segel.
- [ ] Log worker disimpan: kepala rantai segel tercatat di sana tiap pukul 03.00 WIB.

### Open Items Pemilik / Legal Sebelum Rilis Publik
| ID | Prioritas | Item Terbuka | Catatan |
|---|---|---|---|
| **OI-01** | **P0** | Payment gateway produksi (Xendit/Midtrans/Tripay/Duitku) & kredensial merchant | Saat ini sandbox (`SANDBOX_FAKE`). |
| **OI-02** | **P0** | Supplier H2H produksi (Digiflazz/VIP Reseller/Apigames) & webhook callback | Saat ini sandbox (`SANDBOX_FAKE`). |
| **OI-04** | **P0** | Badan usaha, alamat resmi, NPWP untuk footer/invoice & pendaftaran PSE Komdigi | Kepatuhan legal Indonesia (UU PDP & PSE). |
| **OI-03** | **P1** | Penyedia WhatsApp API (`WA_PROVIDER_URL` / BSP / Meta Cloud) | Adapter jujur mengembalikan `NOT_CONFIGURED` bila kosong. |
| **OI-05** | **P1** | Izin & lisensi final penggunaan artwork/logo game dari publisher/distributor | Aset di `static/img/` siap diganti kapan saja lewat CMS Game. |
| **OI-17** | **P1** | Kredensial SMTP transaksional produksi & Google OAuth client | Domain pengirim, SPF/DKIM/DMARC. |
| **OI-14** | **P1** | Keputusan implementasi PIN transaksi saldo (opsional fase 2 / sebelum rilis dompet besar) | Validasi UI/UX sudah siap jika diaktifkan. |
| **OI-09 / OI-12** | **P2** | Domain, hosting, Cloud Storage S3/R2/MinIO (`STORAGE_DIR`), & reverse proxy HTTPS | Sesuai arsitektur `05_ARCHITECTURE.md`. |
| **OI-16** | **P2** | Penyimpanan replay TOTP 30 detik (opsional penguatan 2FA lanjutan) | Rate limit 10/menit pada endpoint 2FA sudah aktif. |

## Memasang supplier JosJis Topup

1. Di josjistopup.com: aktifkan 2FA, buka Akun > API, nyalakan akses API, isi saldo.
2. Simpan API key sebagai `SUPPLIER_JOSJIS_API_KEY` di server, lalu nyalakan ulang aplikasi. Jangan simpan di repo atau chat.
3. Di halaman yang sama isi URL webhook `{APP_URL}/api/webhooks/supplier/JOSJIS` dan IP server produksi di whitelist.
4. CMS > Supplier: buat supplier dengan adapter JosJis Topup, lalu petakan SKU ke `product_id` JosJis.
5. Klik Sinkron harga: saldo harus terisi dan tidak ada peringatan gagal. SKU mode manual yang modalnya di atas harga jual akan dinonaktifkan otomatis.
6. Uji satu pesanan nominal kecil sampai sukses sebelum dibuka untuk pelanggan. Cocokkan nilai pilihan server (mis. Genshin Impact) dengan `options` di `/categories`.
7. Bila API key diganti di JosJis, ganti juga di server saat itu juga: tanda tangan webhook memakai kunci yang sama.

## Memasang supplier Lapakgaming

1. Daftarkan IP server produksi (IPv4 dan IPv6 bila ada) di dashboard Lapakgaming > Config Management.
2. Simpan kunci sebagai `SUPPLIER_LAPAKGAMING_SECRET_KEY` di server, lalu nyalakan ulang aplikasi.
3. CMS > Supplier: buka supplier Lapakgaming hasil migrasi, ganti adapter menjadi Lapakgaming, aktifkan. Kode produk lama langsung terpakai.
4. Klik Sinkron harga dan periksa saldo serta SKU yang dinonaktifkan karena modal di atas harga jual.
5. Uji satu pesanan nominal kecil. Pastikan juga cek status dengan `partner_reference_id` mengenali pesanan itu.
6. Ganti Order Callback di profil Lapakgaming menjadi `{APP_URL}/api/webhooks/supplier/LAPAKGAMING` hanya saat hari pindah, karena situs lama memakai akun yang sama.

## Migrasi data MapleCGG

Skrip: `npm run migrate:maplecgg -- --dump <file.sql> [--exclude <id,id>] [--apply]`. Tanpa `--apply` skrip hanya membaca dump. Dump berisi data pribadi: simpan di luar repo.

1. Tutup pemesanan di situs lama, tunggu pesanan berjalan selesai, matikan cron lama (`order_combo.php`, `service_combo.php`), lalu ekspor dump baru. Saldo BOT COMBO di situs lama jangan dinolkan sebelum langkah ini.
2. Jalankan tanpa `--apply`. Bandingkan jumlah akun, saldo, poin, dan pesanan dengan situs lama.
3. Cadangkan DB baru (`npm run db:verify-backup`), lalu jalankan dengan `--apply`. Hasil akhir harus `COCOK` untuk pengguna dan pesanan.
4. Tinjau game berstatus draf di CMS: harga, sampul, panduan, dan supplier. Terbitkan satu per satu.
5. Isi nomor WhatsApp CS di Pengaturan toko. Tanpa nomor itu, pembeli game login tidak mendapat tombol WhatsApp.
6. Klien meninjau harga Reseller sebelum situs dibuka.

Aturan yang dipakai skrip:

- Aman diulang. Data yang sudah ada tidak ditimpa, termasuk perubahan admin. Saldo pengguna juga hanya dikreditkan sekali, jadi impor pengguna untuk produksi harus memakai dump terakhir.
- Bila impor terhenti di tengah, jalankan ulang perintah yang sama dengan dump yang sama. Impor melanjutkan sisanya tanpa menggandakan.
- Akun internal (ID lama 5 dan 20) masuk dengan saldo dan poin 0; pesanannya ditandai internal (D-054). `--exclude` hanya untuk menahan akun lain bila perlu.
- Pesanan belum selesai, isi saldo, tukar poin, dan upgrade tidak masuk sebagai pesanan.
- Kategori "Login" yang aktif masuk sebagai draf dan dikerjakan manual (D-055). Data akun game hanya disimpan bila pasti bukan kata sandi.
- Supplier lama dicatat nonaktif: hanya membawa harga modal.
