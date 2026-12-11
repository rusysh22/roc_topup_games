// UserPromptSubmit hook: pengingat sangat singkat di setiap prompt (± 80 token)
// agar model flash tidak melantur dari spek.
process.stdout.write(
  "[Pengingat presisi] Kerjakan hanya yang diminta + sub-tugas aktif di progress/CURRENT_TASK.md. " +
    "Sebutkan bagian dokumen yang kamu ikuti (mis. 07 §7 ItemCard, 08 C7). Nilai visual dari design/tokens.css, bukan karangan. " +
    "Baca file sebelum mengedit. Bila spek tidak jelas, tanya dulu.\n",
);
