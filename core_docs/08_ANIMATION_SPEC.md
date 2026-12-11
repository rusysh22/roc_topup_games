# 08 — Catatan Animasi (Motion Spec)

Tujuan animasi: **memberi umpan balik dan rasa "game HUD"**, bukan hiasan. Setiap animasi harus menjawab salah satu: "aksiku diterima", "ada yang berubah", "sedang berproses", atau "berhasil".

## 1. Token gerak

| Token | Nilai | Pakai untuk |
|---|---|---|
| `--dur-instant` | 80ms | Tekan tombol, toggle |
| `--dur-fast` | 140ms | Hover, fokus, warna |
| `--dur-base` | 220ms | Pilih kartu, buka akordeon, toast |
| `--dur-slow` | 360ms | Sheet, dialog, transisi section |
| `--dur-hero` | 600–900ms | Layar sukses, hitungan angka |
| `--ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Default masuk |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Keluar |
| `--ease-snap` | `cubic-bezier(0.3, 1.3, 0.5, 1)` | Pilihan terkunci (sedikit overshoot, maks 1×) |
| `--ease-linear` | `linear` | Progress, scanline, hitung mundur |

Aturan:
- Animasikan hanya `transform`, `opacity`, `clip-path`, `background-position`, `color`/`border-color`. Jangan animasikan `width/height/top/left`.
- Tidak ada animasi yang memblokir input lebih dari 220ms.
- **CSS dulu.** Pakai `motion` (Framer Motion) hanya untuk: sheet tarik (drag), layout shift ringkasan, layar sukses. Lazy-load.
- `prefers-reduced-motion: reduce` → semua gerak diganti fade 120ms atau tanpa animasi; hitung angka langsung ke nilai akhir; scanline/shimmer mati.

## 2. Katalog animasi

### Global & navigasi

| # | Elemen | Pemicu | Animasi | Durasi / easing | Reduced motion |
|---|---|---|---|---|---|
| G1 | Header | Scroll > 8px | Latar `--void`→`--graphite`, border bawah fade-in | 140ms ease-out | Sama (warna saja) |
| G2 | Transisi halaman | Navigasi antar rute | Konten baru: opacity 0→1 + translateY 8px→0. Pakai View Transitions API bila didukung | 220ms ease-out | Fade 120ms |
| G3 | Tautan / tombol sekunder | Hover | Border `--steel`→`--bone` | 140ms | Sama |
| G4 | Tombol utama hijau | Hover / tekan | Hover: latar `--volt-press` + chamfer sudut "menyala" (pseudo-element garis 1px bergeser 4px). Tekan: scale 0.98 | 140ms / 80ms | Warna saja |
| G5 | Fokus keyboard | `:focus-visible` | Outline 2px `--volt` muncul instan (tanpa animasi — aksesibilitas) | 0 | Sama |
| G6 | Toast | Muncul / hilang | Masuk dari kiri 16px + fade; garis kiri warna semantik "terisi" dari atas ke bawah menunjukkan sisa waktu tampil (4 dtk) | 220ms / linear 4s | Fade, tanpa garis waktu |
| G7 | Skeleton | Loading | Sapuan cahaya diagonal `--bone` 4% bergerak kiri→kanan | 1.4s linear loop | Blok statis |

### Beranda

| # | Elemen | Pemicu | Animasi | Durasi / easing | Reduced motion |
|---|---|---|---|---|---|
| H1 | Banner carousel | Auto tiap 6 dtk | Slide geser horizontal + gambar slide aktif sedikit zoom 1.0→1.03 selama tayang (Ken Burns halus) | 500ms ease-out / 6s linear | Ganti instan, tanpa zoom |
| H2 | Indikator slide | Saat slide tayang | Segmen garis aktif terisi hijau kiri→kanan selama 6 dtk (progress) | 6s linear | Segmen aktif penuh statis |
| H3 | Flash sale countdown | Tiap detik | Digit yang berubah: slide ke atas 6px + fade (seperti flip counter ringan) | 180ms ease-out | Ganti teks |
| H4 | Bar kuota flash sale | Masuk viewport | Bar terisi dari 0 ke nilai | 600ms ease-out | Langsung nilai |
| H5 | Kartu game | Masuk viewport (pertama kali) | Stagger: opacity 0→1 + translateY 12px→0, jeda 30ms per kartu, maks 12 kartu | 280ms ease-out | Tanpa |
| H6 | Kartu game | Hover (desktop) | Gambar scale 1.04; garis chamfer kanan-atas tergambar hijau (clip-path stroke); nama → hijau | 220ms ease-out | Warna saja |
| H7 | Kartu game | Tap (mobile) | Scale 0.97 lalu kembali | 80ms + 140ms | Tanpa |
| H8 | Tab kategori | Ganti tab | Garis bawah hijau bergeser ke tab baru (shared indicator), grid fade-swap | 220ms ease-snap | Langsung |
| H9 | Angka kepercayaan | Masuk viewport | Hitung naik 0→nilai | 900ms ease-out | Langsung nilai |
| H10 | Pencarian dropdown | Ketik | Panel muncul: scaleY 0.96→1 dari atas + fade; hasil stagger 20ms | 140ms | Fade |

### Halaman produk & checkout

| # | Elemen | Pemicu | Animasi | Durasi / easing | Reduced motion |
|---|---|---|---|---|---|
| C1 | Header produk | Load | Cover game masuk dengan clip-path reveal dari kiri ke kanan | 360ms ease-out | Tanpa |
| C2 | Langkah selesai | Langkah valid | Border kiri section berubah `--steel`→`--volt` dengan isi garis dari atas ke bawah; ikon ✓ muncul scale 0.6→1 | 220ms ease-snap | Warna saja |
| C3 | Cek ID — proses | Semua field ID valid | Garis "scanline" hijau tipis bergerak kiri→kanan di bawah field + teks "Mengecek ID…" | 900ms linear loop | Teks + titik statis |
| C4 | Cek ID — sukses | Nickname diterima | Kotak hasil membuka (height via grid-rows 0fr→1fr), nickname muncul **efek ketik** (typewriter, 18ms/karakter, maks 400ms total) | 220ms + ≤400ms | Muncul langsung |
| C5 | Cek ID — gagal | Tidak ditemukan | Field bergoyang horizontal 3× (±4px) + border peach | 300ms | Border peach saja |
| C6 | Kartu nominal | Hover | Border `--steel`→`--fog`, ikon item naik 2px | 140ms | Warna saja |
| C7 | Kartu nominal | Dipilih | Border menggambar diri mengelilingi kartu (stroke-dashoffset) lalu chamfer menyala; latar `--volt-tint` fade; centang pojok scale-in. Kartu lain yang sebelumnya terpilih: kebalikannya | 220ms ease-snap | Ganti state instan |
| C8 | Ringkasan — nilai berubah | Nominal/metode/promo berubah | Angka total "rolling" ke nilai baru (digit bergulir vertikal); baris yang berubah disorot latar `--volt-tint` lalu pudar | 400ms ease-out / highlight 800ms | Ganti angka |
| C9 | Ringkasan — baris promo | Promo berhasil | Baris diskon masuk dari atas (layout animation), angka peach | 220ms | Langsung |
| C10 | Grup pembayaran | Buka / tutup | Akordeon grid-rows 0fr↔1fr, chevron rotate 180° | 220ms ease-out | Instan |
| C11 | Opsi pembayaran | Dipilih | Radio persegi terisi dari tengah, logo dari putih-monokrom → berwarna | 140ms | Instan |
| C12 | Tombol Beli — nonaktif → aktif | Semua langkah valid | Tombol dari `--graphite` → `--volt` dengan sapuan cahaya sekali lewat kiri→kanan ("ready" cue) | 360ms | Warna saja |
| C13 | Tombol Beli — klik saat belum lengkap | Klik | Daftar langkah belum lengkap berkedip peach 1×, halaman scroll halus ke langkah pertama yang belum lengkap | 220ms + smooth scroll | Scroll instan |
| C14 | Mobile checkout bar | Nominal pertama kali dipilih | Bar naik dari bawah | 260ms ease-out | Muncul instan |
| C15 | Sheet ringkasan (mobile) | Tarik ke atas | Mengikuti jari (drag), lepas → snap ke terbuka/tertutup dengan pegas ringan | spring stiffness 400, damping 40 | Tanpa drag, tap buka/tutup |
| C16 | Dialog konfirmasi | Buka | Overlay fade; panel translateY 16px→0 + fade | 220ms | Fade |
| C17 | Membuat order | Klik Bayar | Teks tombol diganti 3 segmen garis yang terisi bergiliran (bukan spinner bulat) | loop 900ms | Teks "Memproses…" |

### Halaman pembayaran & status

| # | Elemen | Pemicu | Animasi | Durasi / easing | Reduced motion |
|---|---|---|---|---|---|
| P1 | QR code | Tampil | Muncul dengan "scan reveal": garis hijau menyapu dari atas ke bawah membuka QR | 600ms linear | Muncul langsung |
| P2 | QR menunggu | Selama menunggu | Bingkai sudut (4 siku) berdenyut opacity 0.5↔1 | 1.6s ease-in-out loop | Statis |
| P3 | Salin nomor VA | Klik salin | Ikon salin → centang (cross-fade), teks "Tersalin" 1.5 dtk | 140ms | Sama tanpa fade |
| P4 | Hitung mundur | Tiap detik | Seperti H3; < 5 menit warna transisi ke peach; < 60 dtk digit detik berdenyut | 180ms | Ganti teks |
| P5 | Stepper status | Status maju | Garis penghubung terisi hijau ke langkah berikut; node baru "terkunci" scale 0.8→1 dengan cincin persegi memudar keluar | 400ms ease-snap | Langsung |
| P6 | Status "Diproses" | Menunggu supplier | Titik indikator berdenyut + teks berganti tiap 4 dtk ("Menghubungi server game…", "Mengirim item…") | 1.2s loop | Teks statis |
| P7 | **Layar sukses** | Order `SUCCESS` | Urutan: (1) panel membuka dengan clip-path dari tengah, (2) ikon centang persegi digambar (stroke), (3) jumlah item hitung naik, (4) partikel kecil persegi hijau & putih (maks 24, 700ms) menyebar dari ikon — "level up". Sekali saja, tidak loop | total ±1.2s | Panel + teks muncul langsung, tanpa partikel |
| P8 | Layar gagal | Order `FAILED` | Ikon silang peach digambar, panel bergetar 1× ringan | 300ms | Statis |
| P9 | Poin masuk | Setelah sukses | "+23 poin" naik 8px + fade di dekat saldo poin header | 600ms | Teks statis |

### Akun

| # | Elemen | Pemicu | Animasi | Durasi | Reduced motion |
|---|---|---|---|---|---|
| A1 | Saldo header | Saldo berubah | Angka rolling (seperti C8) | 400ms | Ganti angka |
| A2 | Progres tier | Masuk viewport | Bar terisi hijau | 600ms ease-out | Langsung |
| A3 | Hapus ID tersimpan | Hapus | Baris collapse + fade, toast dengan "Urungkan" | 220ms | Instan |

### CMS

CMS mengutamakan kecepatan kerja: **hanya** G3, G5, G6, G7, C10, P3 + transisi dialog/drawer 180ms. Tidak ada partikel, scanline, atau rolling number di CMS (kecuali angka KPI dashboard boleh hitung naik 400ms sekali saat halaman dibuka).

## 3. Implementasi

- File `apps/web/src/styles/motion.css`: token + keyframes (`scanline`, `shimmer`, `draw-border`, `digit-up`, `shake-x`, `pulse-dot`, `qr-reveal`).
- Hook `useCountUp(value, { duration })` dan komponen `<RollingNumber value />` (digit kolom `translateY`), satu sumber untuk C8, H9, A1.
- Komponen `<SuccessBurst />` (canvas 2D ringan atau 24 `<span>` absolut), lazy-load hanya di halaman order.
- Sound effect: **tidak** di MVP. Bila ditambah nanti, default mati dengan toggle.
- Uji: Playwright dengan `reducedMotion: 'reduce'` memastikan tidak ada elemen ber-animasi > 150ms; snapshot visual di dua mode.
