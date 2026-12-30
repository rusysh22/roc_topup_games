# 07 — Design System: Rusydani Diamond

Konsep: **HUD gamer yang tenang.** Latar hitam pekat, teks putih tulang, satu warna aksi (hijau neon) dan satu warna sinyal (merah peach). Bentuk bersudut dengan potongan sudut (chamfer) seperti panel HUD game — bukan kartu membulat, bukan pill. Referensi pratinjau visual: `design/mockup.html`.

## 1. Prinsip

1. **Satu aksi, satu warna.** Hijau neon hanya untuk: tombol utama, pilihan aktif, sukses, fokus. Jika semuanya hijau, tidak ada yang penting.
2. **Peach = perhatian.** Diskon, flash sale, error, kedaluwarsa. Bukan dekorasi.
3. **Angka adalah pahlawan.** Jumlah diamond, harga, total, hitung mundur: besar, tebal, `tabular-nums`.
4. **Informasi muncul di tempat dipakai.** Hint di bawah field, total di ringkasan. Tidak ada popup penuh teks.
5. **Dekorasi tipis.** Garis 1px, grid halus, satu potongan sudut. Tidak ada blob, glow besar, glassmorphism, atau gradien ungu.

## 2. Anti "AI slop" — DILARANG

| Jangan | Gantinya |
|---|---|
| Pill / chip `rounded-full` untuk tab, filter, badge, tombol | Segmented control persegi, tag bersudut 2px, label teks + garis bawah |
| Gradien ungu–biru, mesh gradient, blob blur | Latar solid `--void`, grid 1px opasitas 4% |
| Glassmorphism (`backdrop-blur` + transparan) di kartu | Permukaan solid `--carbon` dengan border `--steel` |
| Emoji sebagai ikon (🔥💎⚡) | Ikon garis `lucide` 1.5px atau ikon item game asli |
| Hero generik "Level Up Your Game ✨" + 3 kartu fitur ikon | Hero = banner promo nyata dari CMS + langsung katalog |
| Shadow besar lembut (`shadow-2xl`) | Tanpa shadow; elevasi lewat warna permukaan + border |
| Teks gradien | Teks solid; aksen dengan warna hijau penuh pada satu kata maksimal |
| Font "gaming" dekoratif (Orbitron, Press Start, Audiowide) atau campur banyak font | **Lexend** saja (lihat §4), mono hanya untuk kode |
| Border radius besar (16–24px) | Radius 2–4px + chamfer |
| Banyak badge berwarna di satu kartu | Maks 1 badge per kartu |
| Copy berlebihan ("Unleash", "Seamless", "Elevate") | Kalimat pendek, kata kerja langsung: "Pilih nominal", "Bayar" |

## 3. Warna

Storefront **dark only**. CMS dark default + light opsional (lihat `09_CMS_SPEC.md`).

### 3.1 Token dasar

| Token | Hex | Peran |
|---|---|---|
| `--void` | `#0A0B0A` | Latar halaman |
| `--carbon` | `#121412` | Permukaan (kartu, panel) |
| `--graphite` | `#1A1D1A` | Permukaan naik (hover, input, header sticky) |
| `--steel` | `#2A2F2A` | Border, divider |
| `--ash` | `#5E665E` | Teks nonaktif, placeholder |
| `--fog` | `#9AA39A` | Teks sekunder |
| `--bone` | `#F2F5EF` | Teks utama ("putih") |
| `--white` | `#FFFFFF` | Logo, ikon di atas gambar game |
| `--volt` | `#39FF7A` | **Hijau neon** — aksi utama, aktif, sukses, fokus |
| `--volt-press` | `#24E063` | Hover/tekan tombol hijau |
| `--volt-ink` | `#06210F` | Teks di atas hijau |
| `--volt-tint` | `rgba(57,255,122,0.08)` | Latar pilihan aktif |
| `--peach` | `#FF6B5C` | **Merah peach** — diskon, flash sale, error, urgensi |
| `--peach-press` | `#F0503F` | Hover/tekan |
| `--peach-tint` | `rgba(255,107,92,0.10)` | Latar pesan error/promo |

Kontras WCAG (dihitung): `--bone` di `--void` 17,9:1 · `--fog` di `--void` 7,6:1 · `--fog` di `--carbon` 7,1:1 · `--volt` di `--void` 14,8:1 · `--volt-ink` di `--volt` 12,8:1 · `--peach` di `--void` 7,1:1 · `--ash` di `--void` 3,3:1 (hanya untuk teks nonaktif/placeholder, bukan info penting). **Harga coret termasuk info penting** (dasar besar diskon) → `--fog`, bukan `--ash` (D-014, ditemukan axe di Batch 01). Teks di atas latar `--peach` pakai `--void`, bukan putih (putih di peach hanya 2,8:1).

### 3.2 Arti warna (semantic)

| Situasi | Warna |
|---|---|
| Tombol utama (Beli, Bayar, Simpan) | Latar `--volt`, teks `--volt-ink` |
| Tombol sekunder | Transparan, border `--steel`, teks `--bone`; hover border `--bone` |
| Tombol bahaya (Hapus, Refund, Tolak) | Border & teks `--peach`; versi solid hanya di dialog konfirmasi |
| Pilihan aktif (nominal, metode, tab) | Border 1.5px `--volt` + latar `--volt-tint` + sudut chamfer menyala |
| Sukses | `--volt` |
| Diproses / menunggu | `--bone` + indikator titik berdenyut |
| Diskon, harga coret %, flash sale | `--peach` |
| Error, gagal, kedaluwarsa | `--peach` |
| Info netral | `--fog` |

Tidak ada kuning/amber/biru di storefront. Status "menunggu" dibedakan dengan animasi, bukan warna ketiga.

## 4. Tipografi

**Sejak D-067 (2026-12-30) font bawaan adalah Inter; Owner bisa memilih Inter, Plus Jakarta Sans, atau Lexend di CMS › Setelan toko.** Selalu pakai `var(--font-sans)`; "Lexend" di tabel berarti font terpilih. Keputusan awal: satu keluarga untuk semua teks, **Lexend** (2026-12-11). Bersih, sangat mudah dibaca, bentuknya lebar dan tegas sehingga cocok untuk angka harga & jumlah diamond. Self-host via `@fontsource-variable/lexend` (variable font, axis `wght` 100–900, subset latin, `font-display: swap`) — tidak ada request font ke server luar. Mono hanya untuk nomor VA / invoice / kode voucher: **JetBrains Mono** (`@fontsource/jetbrains-mono`).

| Token | Font | Ukuran / tinggi baris | Berat | Letter-spacing | Pakai untuk |
|---|---|---|---|---|---|
| `display` | Lexend | 38/44 (mobile 28/34) | 700 | -0.02em | Judul hero, total besar di layar sukses |
| `h1` | Lexend | 28/36 (mobile 22/30) | 700 | -0.015em | Nama game di halaman produk |
| `h2` | Lexend | 20/28 | 600 | -0.01em | Judul langkah, judul section |
| `h3` | Lexend | 16/24 | 600 | 0 | Judul kartu |
| `body` | Lexend | 15/24 | 400 | 0 | Teks umum |
| `small` | Lexend | 13/20 | 400 | 0 | Hint, meta |
| `micro` | Lexend | 11/14, UPPERCASE | 600 | 0.08em | Label kecil (OTOMATIS, TERLARIS) |
| `num-xl` | Lexend | 26/32 | 700 | -0.01em | Total, jumlah diamond di kartu |
| `mono` | JetBrains Mono | 18/24 | 500 | 0 | Nomor VA, invoice, kode voucher |

Aturan:
- Lexend cenderung lebar — ukuran dibuat sedikit lebih kecil dari biasa dan judul memakai letter-spacing negatif agar tidak "melebar".
- Angka harga/total memakai `font-variant-numeric: tabular-nums`. Batch 01 wajib memverifikasi Lexend mendukung fitur `tnum`; bila tidak, `<RollingNumber>` dan countdown memakai sel digit lebar tetap (`width: 0.62em` per digit) agar angka tidak bergeser.
  - **Terverifikasi Batch 01 (D-013): Lexend TIDAK punya `tnum`** (GSUB hanya `ccmp dnom frac liga locl numr`; lebar digit 0,500–0,620em). `tabular-nums` tidak berefek pada Lexend → angka yang berubah (RollingNumber, CountUp, Countdown) memakai kelas `.digit-cell` (0,62em). Kolom angka sejajar di tabel CMS (Batch 02+) juga perlu `.digit-cell` atau rata kanan.
- Judul tidak pernah ALL CAPS (hanya `micro`). Maks 2 berat per komponen. Berat 300 ke bawah tidak dipakai (tipis di latar gelap).

## 5. Bentuk & ruang

- **Chamfer**: sudut kanan-atas dipotong 10px (kartu besar) / 6px (tombol, input aktif). Implementasi `clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)`. Border dibuat dengan pseudo-element agar tetap mengikuti potongan.
- Radius: 2px (input, tag), 4px (gambar game). `rounded-full` hanya untuk avatar dan titik radio.
- Grid 8pt. Spasi: 4, 8, 12, 16, 24, 32, 48, 64.
- Kontainer maks 1200px, padding 16 (mobile) / 24 (desktop).
- Grid halaman produk: 12 kolom, gap 24; langkah 8 kolom, ringkasan 4 kolom (sticky top 88px).
- Tekstur latar: segitiga sama sisi 40px (D-063), `--bone` tipis, hanya di header hero & halaman sukses.

## 6. Ikon & gambar

- `lucide-react`, stroke 1.5, ukuran 16/20/24. Ikon tidak berwarna kecuali dalam state aktif (hijau) atau error (peach).
- Kartu game rasio 3:4, gambar penuh, nama di bawah gambar (bukan di atas gambar dengan overlay gelap) agar terbaca. Label region kecil di pojok kiri bawah gambar sebagai tag `micro` persegi.
- Ikon item (diamond, UC, dll.) dari aset supplier/CMS, 32–40px.
- Logo metode bayar: versi monokrom putih secara default, berwarna saat hover/terpilih — mengurangi kebisingan visual daftar pembayaran.

## 7. Komponen storefront

Setiap komponen wajib punya state: default, hover, fokus (outline 2px `--volt` offset 2px), aktif/terpilih, nonaktif, loading, error.

| Komponen | Spesifikasi kunci |
|---|---|
| **Header** | Tinggi 64, latar `--void` → `--graphite` + border bawah saat scroll > 8px. Logo kiri, search tengah (desktop), bahasa + akun kanan |
| **SegmentedTabs** | Persegi, tinggi 40, item dipisah garis 1px; aktif = teks `--bone` + garis bawah 2px `--volt` + latar `--graphite`. Bukan pill |
| **GameCard** | 3:4 gambar + nama (h3) + publisher (small). Hover: gambar zoom 1.04, chamfer menyala hijau, nama jadi hijau |
| **HotProductRow** | Baris horizontal: ikon 48, nama, region, panah. Garis kiri 2px muncul hijau saat hover |
| **StepSection** | Nomor langkah dalam kotak 28×28 bersudut (bukan lingkaran) + judul h2 + status kanan (✓ hijau bila lengkap). Border kiri 2px `--steel` → `--volt` saat lengkap |
| **TextField** | Tinggi 48, latar `--graphite`, border `--steel`, label di atas (bukan floating), hint di bawah. Error: border & hint `--peach` |
| **IdCheckResult** | Kotak `--volt-tint`, ikon centang, "Akun ditemukan" (small) + nickname (h3). Gagal: `--peach-tint` |
| **ItemCard (nominal)** | Grid 2 kol mobile / 3 kol desktop. Atas: ikon item + jumlah `num-xl`; bawah: bonus (small fog), harga (h3), harga coret (small, garis coret, `--fog` — bukan `--ash`, D-014) + `-26%` (peach). Pojok kanan atas: label `micro` OTOMATIS/MANUAL. Terpilih: border volt + chamfer + centang kecil |
| **PaymentGroup / PaymentOption** | Baris tinggi 64: logo 40×24, nama, total akhir di kanan (`h3` tabular). "Termurah" sebagai teks `micro` hijau, bukan badge pill |
| **OrderSummary** | Panel `--carbon`, baris label–nilai, divider dashed, Total `num-xl`. Tombol lebar penuh. Daftar langkah belum lengkap di atas tombol |
| **MobileCheckoutBar** | Fixed bawah, tinggi 72, total kiri + tombol kanan; tarik ke atas → sheet ringkasan |
| **Countdown** | Digit `num-xl` dalam sel terpisah `HH : MM : SS`; < 5 menit jadi peach |
| **StatusStepper** | 4 langkah horizontal; garis penghubung terisi hijau sesuai progres |
| **Toast** | Kiri bawah desktop / atas mobile, persegi, garis kiri 3px warna semantik |
| **Dialog** | Lebar maks 520, latar `--carbon`, border `--steel`, overlay `rgba(0,0,0,.72)` tanpa blur |
| **Skeleton** | Blok `--graphite` dengan sapuan cahaya tipis (lihat animasi) |
| **EmptyState** | Ikon garis 32, satu kalimat, satu aksi. Tanpa ilustrasi kartun |

## 8. Layout layar kunci

### Beranda (desktop)
```
┌ Header ────────────────────────────────────────────────────────┐
│ RUSYDANI◆DIAMOND     [ Cari game, voucher…         ]  ID|EN  Masuk │
├────────────────────────────────────────────────────────────────┤
│ ┌ Banner promo (16:6) ───────────────────────────────┐ ┌ Lanjut ┐│
│ │                                                    │ │ top up ││
│ └────────────────────────────────────────────────────┘ │ ML ›   ││
│ ▬▬▬ ▬▬▬ ▬▬▬  (segmen progres slide)                     └────────┘│
│ FLASH SALE  02:14:09   [kartu][kartu][kartu][kartu] →           │
│ Terlaris bulan ini   [baris 4×2]                               │
│ [Games|Voucher|Pulsa|E-Wallet|Live]          ← segmented persegi│
│ [3:4][3:4][3:4][3:4][3:4][3:4]                                 │
│                 Tampilkan lebih banyak                         │
│ 1,2 jt transaksi · 38 dtk rata-rata kirim · 4,9★ · 30+ metode  │
└────────────────────────────────────────────────────────────────┘
```

### Halaman produk (desktop)
```
┌ Cover kecil │ Mobile Legends            ★4,9 · 120rb terjual ──┐
│             │ Moonton · OTOMATIS ±1 menit                      │
├──────────────────────────────────────────┬─────────────────────┤
│ ▌1 Data akun                       ✓     │ RINGKASAN PESANAN   │
│   [User ID      ] [Zone ID ]  (?)        │ Mobile Legends      │
│   ✓ Akun ditemukan: RakaGG               │ 86 Diamond          │
│ ▌2 Pilih nominal                         │ ID 123456 (7890)    │
│   [Diamond|Weekly Pass|Recharge Bonus]   │ RakaGG              │
│   [ 86 ][172 ][257 ]                     │ - - - - - - - - -   │
│   [344 ][429 ][514 ]                     │ Subtotal  Rp 23.590 │
│ ▌3 Metode pembayaran                     │ Biaya     Rp    240 │
│   QRIS ............ Rp 23.830  TERMURAH  │ Promo    –Rp  2.000 │
│   ▸ E-Wallet  ▸ Virtual Account  ▸ Retail│ TOTAL   Rp 22.070   │
│ ▌4 Kode promo   [        ] [Pakai]       │ +23 poin            │
│ ▌5 Kontak       [08xxxxxxxx]             │ [   Beli Sekarang  ]│
│ [Cara top up | S&K | Ulasan (1.204)]     │                     │
└──────────────────────────────────────────┴─────────────────────┘
```

### Mobile
Langkah bertumpuk penuh; `MobileCheckoutBar` di bawah: `Total Rp 22.070  [Beli Sekarang]`.

## 9. Tailwind / CSS

- Tailwind v4 `@theme` mendefinisikan token di atas sebagai CSS variable; komponen tidak boleh menulis hex langsung.
- Utilitas tambahan: `.chamfer`, `.chamfer-sm`, `.num` (`font-variant-numeric: tabular-nums`), `.grid-texture`.
- Lint aturan: larang kelas `rounded-full` (kecuali `avatar`/`radio`), `bg-gradient-*`, `backdrop-blur-*`, `shadow-xl|2xl` via test `tests/unit/design-guard.test.ts`.
