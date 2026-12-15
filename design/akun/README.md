# Situs demo HTML statis: toko, akun, admin, halaman pendukung

Dashboard akun pelanggan versi **satu file HTML**, menyatu dengan halaman toko `design/mockup.html`.
Data contoh sama dengan `apps/web/src/fixtures/account.ts` (DEMO, bukan data pelanggan); label "Demo" tampil di atas.

## Alur pengguna

1. Di toko, klik **Masuk** → isi nomor WA / username → **Masuk sekarang**.
2. Tombol header berubah jadi avatar + nama dengan **dropdown profil**: Akun saya, Pesanan saya, Saldo, Poin,
   ID game tersimpan, Pengaturan & keamanan, Keluar. Tiap item membuka `akun/#<halaman>`.
3. Di halaman akun, dropdown yang sama ada di header (plus **Kembali ke toko**); logo & kolom cari kembali ke toko.
4. **Top up** pada ID game tersimpan membuka checkout game itu di toko dengan User ID/Zone ID terisi.
5. Membuka `akun/` tanpa masuk → diarahkan ke toko dan form masuk terbuka; setelah masuk lanjut ke akun.
6. **Keluar** (dari toko atau akun) menghapus status masuk.

Status masuk demo disimpan di `localStorage` (`rd_demo_user`); prefill top up sementara di `rd_demo_prefill`.
Ini simulasi tampilan, bukan autentikasi. Versi aplikasi asli memakai Better Auth (`apps/web`).

## Halaman (hash route)

`#ringkasan`, `#pesanan`, `#saldo`, `#poin`, `#id-game`, `#pengaturan`.

## Admin / CMS

- `design/admin/index.html` → URL `/admin/`: halaman **Masuk admin** (kredensial contoh terisi, label Demo).
- Setelah masuk, layar CMS mockup terbuka dan URL tetap `/admin/` (refresh tetap di CMS).
- Header CMS: **Lihat toko** (kembali ke `/`) dan **Keluar** (hapus status admin → halaman masuk admin).
- Status masuk admin demo: `localStorage` `rd_demo_admin`. CMS asli (data nyata) ada di `apps/web` (Batch 02, butuh database).

## Bar pemilih layar mockup

Disembunyikan untuk pengunjung. Tambahkan `?mockup` di URL (mis. `/?mockup`) untuk memunculkannya saat demo internal.

## Halaman toko lain (menu baris kedua header)

| URL | Isi |
|---|---|
| `/cek-pesanan/` | Lacak pesanan via invoice / no. WhatsApp (status + timeline) + **Transaksi terbaru** (10 terakhir, nama disamarkan, update tiap ±4 dtk) |
| `/daftar-harga/` | Harga per game & nominal untuk tier Umum / Member / Reseller, cari game & nominal, label Habis, tombol Top up |
| `/peringkat/` | Pembeli teratas (nama disamarkan) + produk terlaris, periode bulan berjalan |
| `/kalkulator-ml/` | Winrate (menang beruntun), Zodiac & Magic Wheel (maks. diamond sampai jaminan; asumsi bisa diubah) |
| `/bantuan/` | Kanal kontak (live chat, WhatsApp, KakaoTalk, email) + FAQ |

- Menu **Top up** = dropdown kategori (Game, Voucher, Pulsa & Data, E-Wallet, Live Streaming) → katalog beranda.
- Tombol **Chat CS** mengambang di semua halaman toko (demo: balasan otomatis + pintasan WhatsApp/KakaoTalk/Email).
- Beranda punya blok **Transaksi terbaru**.
- Halaman-halaman ini dirender oleh `index.html`; folder `cek-pesanan/` dll. hanya berisi pengalih kecil agar URL bersih & bisa di-refresh. Navigasi memakai riwayat browser (tombol Kembali jalan).
- Data semua halaman = contoh (Demo). Di aplikasi asli: harga/stok dari supplier + CMS, feed & peringkat dari pesanan nyata.

## Deploy (VPS, folder `site/`)

```
site/index.html                ← design/mockup.html
site/static/                   ← static/
site/akun/index.html           ← design/akun/index.html
site/admin/index.html          ← design/admin/index.html
site/cek-pesanan/index.html    ← design/cek-pesanan/index.html
site/daftar-harga/index.html   ← design/daftar-harga/index.html
site/peringkat/index.html      ← design/peringkat/index.html
site/kalkulator-ml/index.html  ← design/kalkulator-ml/index.html
site/bantuan/index.html        ← design/bantuan/index.html
```

Tautan antarhalaman relatif (`akun/` dan `../`), jadi cukup salin dengan susunan di atas.
Buka lokal tanpa server juga bisa: `design/mockup.html` ↔ `design/akun/index.html`.

## Cek otomatis

```bash
cd design/akun && node check.cjs   # butuh Playwright global; screenshot shot-*.png (di-ignore git)
```
