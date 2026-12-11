# 00 — Konsep Vibe Coding: Rusydani Diamond

Vibe coding di proyek ini artinya: **kamu (pemilik) memegang arah & keputusan, AI agent mengerjakan implementasi per batch**, dan semua konteks disimpan di file, bukan di ingatan percakapan. Sesi baru bisa dimulai kapan saja tanpa kehilangan arah, karena agent selalu membaca "ingatan" proyek terlebih dahulu.

## 1. Struktur folder

```
roc_topup_games/
├─ CLAUDE.md                     ① Pintu masuk agent: urutan baca + aturan inti (dibaca otomatis)
├─ README.md                     Cara menjalankan proyek (diisi mulai Batch 00)
│
├─ core_docs/                    ② SPESIFIKASI — "apa yang dibangun" (jarang berubah)
│  ├─ 00_VIBE_CODING_GUIDE.md      dokumen ini
│  ├─ 01_MASTER_PROMPT.md          peran agent + protokol tiap batch
│  ├─ 02_PRD.md                    kebutuhan produk (sumber kebenaran fitur)
│  ├─ 03_MEMORY.md                 ③ INGATAN — status terkini & fakta permanen
│  ├─ 04_AGENT_RULES_DO_DONT.md    larangan & gerbang kualitas
│  ├─ 05_ARCHITECTURE.md           stack, folder kode, model data, state machine
│  ├─ 06_USER_FLOWS.md             alur besar + jalur gagal (Mermaid)
│  ├─ 07_DESIGN_SYSTEM.md          warna, font, komponen, anti-slop
│  ├─ 08_ANIMATION_SPEC.md         katalog animasi per elemen
│  ├─ 09_CMS_SPEC.md               back office gaya Odoo (pola roc_tax)
│  ├─ 10_PAYMENT_FULFILLMENT.md    gateway, supplier, refund, rekonsiliasi
│  ├─ 11_TEST_AND_ACCEPTANCE.md    strategi tes + skenario penerimaan
│  ├─ 12_BATCH_PROMPTS.md          ④ RENCANA — prompt per batch, berurutan
│  ├─ 13_DECISIONS_AND_OPEN_ITEMS.md  keputusan + pertanyaan terbuka
│  └─ 14_DEEPSEEK_PLAYBOOK.md      4 lapis pengaman agar model flash tetap presisi
│
├─ progress/                     ⑤ PROGRES — "sudah sampai mana" (berubah tiap batch)
│  ├─ PROGRESS.md                  papan status semua batch
│  ├─ CURRENT_TASK.md              ingatan kerja batch aktif (sub-tugas + centang)
│  ├─ CHANGELOG.md                 perubahan per tanggal
│  └─ batch_reports/
│     ├─ _TEMPLATE.md              template laporan batch
│     └─ NN_BATCH_REPORT.md        satu laporan per batch selesai
│
├─ design/                       ⑥ ACUAN VISUAL
│  ├─ mockup.html                  pratinjau layar kunci (buka di browser)
│  ├─ tokens.css                   token visual literal (disalin di Batch 01)
│  └─ screenshots/                 hasil QA visual per batch (opsional)
│
├─ .claude/commands/             ⑦ SLASH COMMAND untuk ritual berulang
│  ├─ start-batch.md               /start-batch NN
│  ├─ next-batch.md                /next-batch (cari & mulai batch berikutnya)
│  ├─ close-batch.md               /close-batch
│  ├─ ui-check.md                  /ui-check
├─ .claude/hooks/                ⑧ PENGAMAN OTOMATIS (sesi DeepSeek): jangkar konteks, brief compact, design guard
├─ .claude/deepseek-settings.json  kunci model + daftar hook
├─ scripts/claude-deepseek.ps1   peluncur Claude Code via Aria Router
│
└─ apps/, prisma/, tests/ …      KODE (dibuat mulai Batch 00; lihat 05_ARCHITECTURE)
```

### Apa disimpan di mana

| Jenis informasi | Lokasi | Siapa mengubah |
|---|---|---|
| Fitur yang diinginkan | `02_PRD.md` | Pemilik (agent mengusulkan) |
| Keputusan (apa & kenapa) | `13_DECISIONS_AND_OPEN_ITEMS.md` | Pemilik memutuskan, agent mencatat |
| Status terkini & fakta yang harus diingat | `03_MEMORY.md` | Agent, tiap akhir batch |
| Progres batch | `progress/PROGRESS.md` | Agent, tiap akhir batch |
| Detail apa yang dikerjakan + hasil tes | `progress/batch_reports/NN_…md` | Agent |
| Riwayat perubahan singkat | `progress/CHANGELOG.md` | Agent |
| Cara menjalankan | `README.md` | Agent |
| Tampilan acuan | `design/mockup.html`, `07`, `08` | Pemilik (agent mengusulkan) |

Aturan: **satu fakta, satu tempat.** File lain cukup merujuk.

## 2. Siklus kerja per batch

```
┌─────────────┐   ┌──────────────┐   ┌────────────┐   ┌──────────────┐   ┌───────────┐
│ 1. Mulai     │ → │ 2. Rencana    │ → │ 3. Bangun   │ → │ 4. Verifikasi │ → │ 5. Tutup   │
│ /start-batch │   │ agent jelaskan│   │ kode + tes  │   │ lint/test/    │   │ /close-   │
│ NN           │   │ tujuan, risiko│   │             │   │ build + UI QA │   │ batch     │
└─────────────┘   └──────────────┘   └────────────┘   └──────────────┘   └─────┬─────┘
       ↑                                                                        │
       │       ┌─────────────────────────────────────────────┐                  │
       └────── │ 6. Kamu review diff + buka di browser,        │ ←───────────────┘
               │    putuskan open item, commit, batch berikut │
               └─────────────────────────────────────────────┘
```

1. **Mulai** sesi baru (konteks bersih). Jalankan `/start-batch 03`. Agent membaca memori, progres, dan prompt batch 03.
2. **Rencana**: agent menyatakan tujuan, file terdampak, risiko, AC. Koreksi bila melenceng — paling murah di sini.
3. **Bangun**: agent menulis kode + tes hanya untuk batch itu.
4. **Verifikasi**: format, lint, typecheck, test, build; batch UI juga dibuka di 1440 & 390 dan dibandingkan dengan mockup.
5. **Tutup**: `/close-batch` → laporan batch, update memori, progres, changelog, keputusan.
6. **Review**: kamu lihat diff & tampilan. Puas → commit (`feat(batch-03): …`). Belum → minta perbaikan di sesi yang sama sebelum menutup.

## 3. Tips agar hasil tidak "AI slop"

- Selalu sebut dokumen acuan saat meminta perubahan UI: "sesuaikan dengan `07` §7 ItemCard dan animasi C7".
- Minta screenshot sebelum/sesudah untuk setiap perubahan visual.
- Bila ada yang tidak kamu suka, tulis aturannya ke `07_DESIGN_SYSTEM.md` §2 (tabel larangan) — agent berikutnya akan mematuhinya, dan `design-guard.test.ts` bisa diperluas.
- Jangan biarkan agent menggabung beberapa batch dalam satu sesi; konteks yang terlalu panjang menurunkan kualitas.
- Keputusan penting (gateway, supplier) diambil oleh kamu dan dicatat sebagai `D-NNN`.

## 4. Konvensi

- Branch: `batch/NN-nama-singkat`. Commit: `feat(batch-NN): …`, `fix(batch-NN): …`, `docs: …`.
- Tanggal selalu absolut (`2026-12-11`), bukan "kemarin".
- Laporan batch selalu jujur: tes yang gagal/dilewati ditulis apa adanya.
