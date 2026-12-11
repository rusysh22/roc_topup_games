// PreCompact hook: stdout menjadi instruksi tambahan untuk ringkasan compact.
// Tujuannya agar detail yang mudah hilang (koreksi pemilik, file yang diubah, tes gagal) tetap terbawa.
process.stdout.write(`Saat meringkas percakapan ini, WAJIB pertahankan secara eksplisit:
1. Batch dan sub-tugas yang sedang dikerjakan (nomor + judul) dan langkah berikutnya yang tepat.
2. Daftar file yang sudah dibuat/diubah di sesi ini, dengan path lengkap.
3. Perintah verifikasi terakhir dan hasilnya (lulus/gagal + pesan error penting, apa adanya).
4. SETIAP koreksi atau preferensi dari pemilik, dikutip kata per kata (terutama soal desain, warna, font, animasi, teks).
5. Keputusan teknis yang dibuat dan alasannya; pertanyaan yang masih menunggu jawaban pemilik.
6. Hal yang sengaja BELUM dikerjakan karena di luar scope.
Jangan meringkas aturan desain menjadi kalimat umum; sebut nilai token/ukuran yang sudah disepakati.
`);
