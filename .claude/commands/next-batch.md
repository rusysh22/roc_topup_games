---
description: Mulai batch berikutnya secara otomatis (tanpa perlu tahu nomornya)
---

1. Baca `progress/PROGRESS.md`.
2. Bila ada batch berstatus 🟨 (berjalan) atau 🔁 (perlu revisi): jangan mulai batch baru. Tampilkan batch itu dan isi `progress/CURRENT_TASK.md`, lalu tanya pemilik: lanjutkan batch itu, atau tutup dulu dengan `/close-batch`. BERHENTI.
3. Bila tidak ada: cari batch ⬜ pertama dari atas yang batch sebelumnya sudah ✅. Bila tidak ada lagi, katakan semua batch selesai. BERHENTI.
4. Cek kolom "Catatan" dan `core_docs/13_DECISIONS_AND_OPEN_ITEMS.md`. Bila batch itu butuh keputusan pemilik yang belum ada (mis. OI-01 gateway untuk adapter nyata di Batch 05), sebutkan dan tanya apakah lanjut dengan mode sandbox.
5. Jalankan prosedur `/start-batch NN` untuk nomor batch tersebut (buat CURRENT_TASK.md, tampilkan rencana, lalu tunggu "lanjut").
