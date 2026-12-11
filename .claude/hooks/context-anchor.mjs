// SessionStart hook (startup|resume|clear|compact): suntikkan "jangkar" konteks singkat.
// Paling penting setelah auto-compact: aturan inti + status + tugas aktif dibaca ulang dari file,
// bukan dari ringkasan yang mungkin sudah melenceng.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

let source = "startup";
try { source = JSON.parse(readFileSync(0, "utf8") || "{}").source || source; } catch {}
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const read = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), "utf8") : "");
const section = (text, heading) => {
  const i = text.indexOf(heading);
  if (i < 0) return "";
  const rest = text.slice(i + heading.length);
  const end = rest.search(/\n## /);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
};

const memory = read("core_docs/03_MEMORY.md");
const progress = read("progress/PROGRESS.md");
const task = read("progress/CURRENT_TASK.md");

const out = [
  `# JANGKAR KONTEKS (${source}) — Rusydani Diamond`,
  source === "compact"
    ? "Konteks baru saja diringkas. Ringkasan bisa tidak presisi: anggap file di bawah ini sebagai kebenaran, dan BACA ULANG file kode yang akan kamu ubah sebelum mengedit."
    : "",
  "## Aturan inti (tidak bisa ditawar)",
  "- Kerjakan HANYA sub-tugas aktif di progress/CURRENT_TASK.md. Jangan menambah fitur/scope lain.",
  "- Desain: dark; token --void #0A0B0A, --carbon, --graphite, --steel, --fog, --bone #F2F5EF, --volt #39FF7A (aksi/sukses), --peach #FF6B5C (diskon/error). Font Lexend saja (JetBrains Mono untuk kode). Chamfer, radius 2–4px. DILARANG: pill/rounded-full, gradien, glass/backdrop-blur, shadow besar, emoji ikon, warna lain.",
  "- Nilai visual diambil LITERAL dari design/tokens.css dan design/mockup.html; ukuran/animasi dari 07_DESIGN_SYSTEM.md & 08_ANIMATION_SPEC.md. Jangan mengarang nilai baru.",
  "- Uang BigInt Rupiah. Status order hanya via state machine. Webhook diverifikasi + idempotent. Teks UI via i18n id+en.",
  "- Ragu atau spek tidak menjawab? BERHENTI dan tanya pemilik. Jangan menebak.",
  "- Setiap selesai satu langkah: jalankan cek (lint/typecheck/test yang relevan), centang di CURRENT_TASK.md.",
  "## Status (03_MEMORY.md)",
  section(memory, "## Status saat ini").slice(0, 1500),
  "## Berikutnya (PROGRESS.md)",
  section(progress, "## Berikutnya").slice(0, 400),
  task ? `## Tugas aktif (progress/CURRENT_TASK.md)\n${task.slice(0, 3000)}` : "## Tugas aktif\nBelum ada. Jalankan /start-batch NN untuk membuat progress/CURRENT_TASK.md.",
].filter(Boolean);

process.stdout.write(out.join("\n") + "\n");
