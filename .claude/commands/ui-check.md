---
description: Periksa tampilan terhadap design system & mockup
argument-hint: <rute, mis. /id/topup/mobile-legends>
---

Periksa tampilan rute `$ARGUMENTS`:

1. Jalankan app, buka rute di 1440px dan 390px, ambil screenshot ke `design/screenshots/`.
2. Bandingkan dengan `design/mockup.html` dan `core_docs/07_DESIGN_SYSTEM.md`.
3. Checklist:
   - [ ] Hanya token warna (void/carbon/graphite/steel/fog/bone/volt/peach); hijau hanya untuk aksi/aktif/sukses, peach hanya diskon/error.
   - [ ] Font Lexend (mono hanya kode). Angka harga tabular, tidak bergeser.
   - [ ] Tidak ada pill, gradien, glass, shadow besar, emoji ikon.
   - [ ] Chamfer pada kartu/tombol utama; radius ≤ 4px.
   - [ ] Fokus keyboard terlihat; target sentuh ≥ 44px.
   - [ ] Animasi sesuai `08_ANIMATION_SPEC.md`; reduced motion menonaktifkan gerak.
   - [ ] Tidak ada overflow horizontal di 390px; teks `en` juga muat.
   - [ ] Semua teks dari i18n, tidak ada nama teknis.
4. Laporkan temuan + perbaikan yang diusulkan. Perbaiki hanya bila diminta.
