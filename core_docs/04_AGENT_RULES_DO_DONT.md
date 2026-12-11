# 04 — Aturan Agent: DO / DON'T / Definisi Kualitas

## DO

1. Desain untuk pemain di HP: target sentuh ≥ 44px, total selalu terlihat, langkah jelas, pesan error yang bisa ditindaklanjuti.
2. Hitung uang dengan `BigInt` Rupiah; persen dalam basis poin; pembulatan eksplisit dan diuji.
3. Kunci harga, biaya, diskon di order saat dibuat; tolak dengan `PRICE_CHANGED` bila berubah sejak ditampilkan.
4. Pakai idempotency key untuk pembuatan order, webhook, job fulfillment, refund.
5. Ubah saldo/poin/kuota promo di dalam transaksi DB dengan row lock atau update bersyarat atomik.
6. Verifikasi signature webhook dari raw body dengan `timingSafeEqual`; cocokkan nominal & referensi.
7. Tulis `OrderEvent` dan `AuditLog` append-only untuk setiap perubahan status, aksi uang, dan aksi CMS sensitif.
8. Validasi semua input dengan Zod di boundary; rate limit endpoint publik (buat order, cek ID, lacak).
9. Ikuti `07_DESIGN_SYSTEM.md` dan `08_ANIMATION_SPEC.md`; pakai token CSS, bukan hex di komponen.
10. Ikuti `09_CMS_SPEC.md`: ListPage/FormPage/Wizard, `fields.ts`, `codes.ts`, izin di server.
11. Teks UI selalu dari kamus i18n `id` + `en`; format Rupiah & tanggal lewat helper `format.ts`.
12. Tangani state kosong / loading / error / sukses / akses ditolak di setiap layar.
13. Laporkan hasil tes dengan jujur, termasuk yang gagal atau dilewati.
14. Perbarui memori & progres di akhir batch (`/close-batch`).

## DON'T

1. JANGAN pakai `float`/`number` untuk uang atau `toFixed` untuk perhitungan.
2. JANGAN mengarang endpoint, field, atau kode error payment gateway / supplier. Tanpa dokumentasi resmi → adapter fake yang ditandai.
3. JANGAN tandai order sukses tanpa konfirmasi supplier (atau aksi manual admin dengan bukti).
4. JANGAN percaya status pembayaran dari redirect/klien; hanya webhook terverifikasi atau `getStatus` server.
5. JANGAN ubah saldo dengan `UPDATE balance = …` langsung tanpa `WalletEntry`.
6. JANGAN simpan rahasia (API key, secret webhook) di DB, Git, log, atau `NEXT_PUBLIC_*`.
7. JANGAN simpan password akun game atau data kartu.
8. JANGAN pakai pill (`rounded-full`) untuk tab/badge/tombol, gradien ungu, glassmorphism, shadow besar, emoji ikon, atau font selain Lexend (+ JetBrains Mono untuk kode).
9. JANGAN tampilkan angka kepercayaan/testimoni/rating karangan. Data demo diberi label "DEMO" dan hanya di DB `*_dev`.
10. JANGAN tampilkan nama teknis (enum, kode error, nama tabel) di UI.
11. JANGAN memperluas scope di luar batch aktif; catat ide di `13_DECISIONS_AND_OPEN_ITEMS.md` bagian "Ide nanti".
12. JANGAN pakai aset/logo game di repo tanpa catatan sumber & izin; gunakan placeholder di dev.
13. JANGAN klaim fitur selesai bila masih mock atau terblokir.

## Gerbang kualitas

- Setiap batch: `format:check`, `lint`, `typecheck`, `test`, `build` hijau.
- Batch yang menyentuh uang/status: integration test dengan Postgres nyata (DB `*_test`), termasuk konkurensi (10 request paralel).
- Batch UI: Playwright di 1440px dan 390px, tanpa overflow horizontal, tes `reducedMotion`, `design-guard.test.ts` lulus.
- Isu P0 (uang salah, status salah, kebocoran data, webhook palsu diterima) memblokir rilis.
