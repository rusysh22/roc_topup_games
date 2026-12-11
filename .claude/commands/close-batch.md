---
description: Tutup batch aktif — laporan, memori, progres, changelog
---

Tutup batch yang sedang berjalan:

1. Pastikan semua sub-tugas di `progress/CURRENT_TASK.md` tercentang; yang belum, jelaskan alasannya.
2. Jalankan `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` (+ integration/E2E bila batch menyentuh uang/status/UI). Catat output asli.
3. Buat `progress/batch_reports/NN_BATCH_REPORT.md` dari `_TEMPLATE.md`. Jujur soal tes gagal/dilewati. Salin bagian "Keputusan / koreksi pemilik" dari CURRENT_TASK.md.
4. Pindahkan koreksi pemilik yang bersifat permanen ke dokumen yang tepat (07 §2 untuk desain, 13 sebagai D-xxx untuk keputusan). Jangan biarkan hanya ada di laporan.
5. Update `core_docs/03_MEMORY.md`: "Fase sekarang", "Batch selesai" (1–2 baris + rujukan laporan), "Batch berikutnya", gotcha baru. Hapus catatan yang sudah tidak benar.
6. Update `progress/PROGRESS.md` (status, tanggal, link laporan) dan `progress/CHANGELOG.md`.
7. Kosongkan `progress/CURRENT_TASK.md` menjadi satu baris: "Tidak ada tugas aktif. Berikutnya: Batch NN+1."
8. Perbarui `README.md` bila cara menjalankan berubah.
9. Tampilkan ringkasan output wajib (Implemented, Files changed, Migrations, Security, Verification, Visual QA, Open items, Next batch). Jangan commit kecuali diminta. STOP.
