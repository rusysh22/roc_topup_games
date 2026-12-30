# Rusydani Diamond — Agent Entry Point

Platform top up game & produk digital (storefront + CMS). Bilingual: Bahasa Indonesia (default, `/id`) dan English (`/en`).

## Urutan baca WAJIB sebelum menulis kode

1. `core_docs/03_MEMORY.md` — status terkini, fakta permanen, batch berikutnya.
2. `progress/PROGRESS.md` — papan progres batch.
3. `core_docs/01_MASTER_PROMPT.md` — peran, protokol eksekusi tiap batch.
4. `core_docs/04_AGENT_RULES_DO_DONT.md` — larangan & definisi kualitas.
5. Dokumen yang relevan dengan batch aktif:
   - Produk: `02_PRD.md`, `06_USER_FLOWS.md`
   - Teknis: `05_ARCHITECTURE.md`, `10_PAYMENT_FULFILLMENT.md`
   - Tampilan: `07_DESIGN_SYSTEM.md`, `08_ANIMATION_SPEC.md`, `design/mockup.html`
   - Admin: `09_CMS_SPEC.md`
   - Kualitas: `11_TEST_AND_ACCEPTANCE.md`
   - Cara kerja presisi (wajib dibaca): `14_DEEPSEEK_PLAYBOOK.md`
6. Prompt batch aktif di `core_docs/12_BATCH_PROMPTS.md`.
7. Tugas aktif: `progress/CURRENT_TASK.md` (bila ada) — kerjakan hanya sub-tugas di sana.

## Aturan inti (ringkas — detail di 04)

- Kerjakan **satu batch saja**, lalu STOP dan tulis laporan di `progress/batch_reports/NN_BATCH_REPORT.md`.
- Uang = integer Rupiah (`bigint`), tidak pernah float.
- Harga dikunci saat order dibuat. Status order hanya berubah lewat state machine di server.
- Webhook pembayaran & supplier: verifikasi signature + idempotent. Tidak ada "sukses palsu".
- Nilai visual diambil literal dari `design/tokens.css` & `design/mockup.html`, tidak dikarang.
- UI mengikuti `07_DESIGN_SYSTEM.md`: dark, hijau neon / hitam / putih / merah peach, **tanpa pill**, tanpa gradient ungu, tanpa emoji sebagai ikon, font lewat `var(--font-sans)`: bawaan **Inter**, bisa diganti Owner ke Plus Jakarta Sans / Lexend (D-067) (mono JetBrains Mono hanya untuk kode VA/invoice).
- CMS mengikuti pola `09_CMS_SPEC.md` (ListPage / FormPage / Wizard, gaya Odoo seperti `roc_tax`).
- Semua teks UI lewat kamus i18n `id` + `en`. Tidak ada nama teknis (enum, kode error) di UI.

## Setelah setiap batch

Update: `03_MEMORY.md`, `progress/PROGRESS.md`, `progress/CHANGELOG.md`, `13_DECISIONS_AND_OPEN_ITEMS.md`, dan buat batch report. Gunakan `/close-batch`.
