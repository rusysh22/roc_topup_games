# 14 — Playbook: Development Presisi dengan DeepSeek Flash

Model flash cepat dan murah, tapi lebih mudah "melantur" pada tugas panjang: lupa aturan setelah konteks diringkas, mengarang nilai desain, atau menambah scope. Proyek ini memasang **4 lapis pengaman** supaya hasilnya tetap sesuai spek.

## Lapis 1 — Konteks pendek & compact dini (otomatis)

| Pengaturan | Nilai | Di mana |
|---|---|---|
| Auto-compact | di ~160k token (`CLAUDE_CODE_AUTO_COMPACT_WINDOW`) — jauh sebelum batas 1M | `scripts/claude-deepseek.ps1` |
| Instruksi ringkasan | hook `PreCompact` mewajibkan ringkasan menyimpan: sub-tugas, file diubah, hasil tes, **koreksi pemilik kata per kata** | `.claude/hooks/precompact-brief.mjs` |
| Jangkar setelah compact | hook `SessionStart` (startup/resume/clear/compact) menyuntik ulang aturan inti + status memori + `progress/CURRENT_TASK.md` **dari file**, bukan dari ringkasan | `.claude/hooks/context-anchor.mjs` |
| Pengingat per prompt | ± 80 token: kerjakan hanya sub-tugas aktif, sebut bagian dokumen, nilai dari `tokens.css`, tanya bila ragu | `.claude/hooks/prompt-reminder.mjs` |

Prinsip: **ingatan kerja ada di file, bukan di chat.** Chat boleh di-compact atau di-`/clear` kapan saja tanpa kehilangan arah.

## Lapis 2 — Penjaga desain otomatis

Hook `PostToolUse` memeriksa setiap file di `apps/` yang baru ditulis/diedit. Bila ada pelanggaran, agent langsung menerima daftar baris + aturan dan wajib memperbaiki:

- `rounded-full` / pill (kecuali avatar & radio)
- gradien dekoratif, `backdrop-blur`, shadow besar
- font selain Lexend / JetBrains Mono
- hex langsung di komponen (harus token), warna di luar palet di storefront
- emoji sebagai ikon
- `parseFloat` / `toFixed` / `Number(harga)` di kode server (uang wajib BigInt)

Pengecualian sah: komentar `design-allow: <alasan>` di baris itu + catat di `13_DECISIONS`.

## Lapis 3 — Sumber kebenaran literal

Model flash paling sering salah saat harus *menafsirkan*. Jadi jangan beri ruang tafsir:

| Butuh | Ambil dari | Bukan dari |
|---|---|---|
| Warna, font, radius, durasi, easing, keyframe | `design/tokens.css` (salin apa adanya) | ingatan / "kira-kira" |
| Tata letak & proporsi layar | `design/mockup.html` (buka & tiru struktur kelasnya) | imajinasi |
| Perilaku komponen & state | `07_DESIGN_SYSTEM.md` §7 | — |
| Animasi per elemen | `08_ANIMATION_SPEC.md` (kode C7, H3, P7, …) | — |
| Teks UI | kamus i18n + tabel microcopy `02_PRD.md` §6.10 | — |

Saat meminta perubahan, **sebut rujukannya**: "ItemCard sesuai 07 §7 + animasi C7, nilai dari tokens.css".

## Lapis 4 — Sub-tugas kecil + verifikasi

Setiap batch dipecah menjadi **3–6 sub-tugas** di `progress/CURRENT_TASK.md` (dibuat oleh `/start-batch`). Aturan:

1. **Rencana dulu, kode kemudian.** Agent menulis CURRENT_TASK.md lalu berhenti menunggu "lanjut" dari kamu. Koreksi di sini paling murah.
2. Satu sub-tugas = ≤ ~8 file, punya AC yang bisa dicek, dan rujukan dokumen per item.
3. Setelah tiap sub-tugas: jalankan cek relevan (lint/typecheck/test; batch UI: screenshot 1440 & 390), centang, tulis 1 baris hasil.
4. Ganti sub-tugas besar → pertimbangkan `/clear` (jangkar + CURRENT_TASK.md memulihkan konteks). Ini lebih presisi daripada membiarkan konteks menumpuk lalu di-compact.
5. Tes yang gagal dua kali dengan perbaikan berbeda → BERHENTI, laporkan, jangan mencoba ke-3 kalinya secara buta.

## Ritme kerja yang disarankan

```
.\scripts\claude-deepseek.ps1 "/start-batch 01"
  → agent membuat CURRENT_TASK.md (rencana sub-tugas) dan berhenti
  → kamu koreksi / ketik "lanjut"
  → agent kerjakan sub-tugas 1, verifikasi, centang
  → (opsional) /clear, lalu "lanjutkan CURRENT_TASK.md"
  → … sampai semua tercentang
  → /ui-check <rute>   (batch UI)
  → /close-batch
Review oleh model yang lebih kuat (opsional tapi sangat disarankan):
  buka sesi Claude biasa → "review diff batch 01 terhadap 07/08/09 dan 04" → perbaiki temuan dengan DeepSeek
```

## Saat hasil tidak sesuai keinginanmu

1. Katakan spesifik apa yang salah + rujukan ("tab kategori harus segmented persegi, 07 §7 SegmentedTabs, bukan pill").
2. Bila itu preferensi baru, minta agent **menuliskannya ke dokumen** (07 §2 tabel larangan, atau 13 sebagai D-xxx). Koreksi yang hanya ada di chat akan hilang saat compact.
3. Bila pelanggarannya bisa dideteksi pola teks, tambahkan aturan ke `.claude/hooks/design-guard.mjs` agar tidak terulang.
