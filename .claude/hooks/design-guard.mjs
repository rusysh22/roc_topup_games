// PostToolUse hook (Write|Edit|MultiEdit): cek file yang baru ditulis terhadap aturan
// 07_DESIGN_SYSTEM.md & 04_AGENT_RULES. Pelanggaran -> exit 2, stderr dibaca agent
// sehingga ia langsung memperbaiki. Tanpa dependensi.
//
// Pengecualian per baris: tambahkan komentar `design-allow: <alasan>` di baris itu.
import { readFileSync, existsSync } from "node:fs";
import { relative, sep } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const file = input?.tool_input?.file_path || input?.tool_input?.path;
if (!file || !existsSync(file)) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const rel = relative(root, file).split(sep).join("/");
if (!/^(apps|packages)\//.test(rel)) process.exit(0); // hanya kode aplikasi
if (!/\.(tsx?|jsx?|css|mjs)$/.test(rel)) process.exit(0);
if (/\.(test|spec)\.[tj]sx?$/.test(rel)) process.exit(0);

const isTokenFile = /(globals|tokens|motion)\.css$/.test(rel);
const isUi = /\/(components|app)\//.test(rel);
const isServer = /\/server\//.test(rel);

const rules = [
  { re: /\brounded-full\b/, msg: "Pill/rounded-full dilarang (07 §2). Pakai radius 2–4px / chamfer. Hanya avatar & titik radio yang boleh.", allow: /avatar|radio/i },
  { re: /\bbg-gradient-|\b(linear|radial|conic)-gradient\(/, msg: "Gradien dekoratif dilarang (07 §2). Pakai permukaan solid token.", skip: isTokenFile },
  { re: /\bbackdrop-blur|backdrop-filter/, msg: "Glassmorphism/backdrop-blur dilarang (07 §2)." },
  { re: /\bshadow-(lg|xl|2xl)\b/, msg: "Shadow besar dilarang (07 §2). Elevasi lewat warna permukaan + border." },
  { re: /font-family\s*:(?![^;]*(Lexend|JetBrains|var\(--font))/i, msg: "Font hanya Lexend (mono: JetBrains Mono untuk kode) (07 §4)." },
  { re: /\bfont-(serif|\[)/, msg: "Font hanya Lexend / JetBrains Mono lewat token (07 §4)." },
  { re: /#[0-9a-fA-F]{3,8}\b/, msg: "Hex langsung di komponen dilarang. Pakai token CSS (--void, --volt, --peach, …) (07 §9).", skip: isTokenFile || !isUi },
  { re: /\b(purple|violet|indigo|fuchsia|pink|blue|sky|amber|yellow|orange)-\d{2,3}\b/, msg: "Warna di luar palet (hijau neon/hitam/putih/peach) dilarang di storefront (07 §3).", skip: !isUi || /\/cms\//.test(rel) },
  { re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, msg: "Emoji sebagai ikon/teks UI dilarang (07 §2). Pakai lucide-react." },
  { re: /\b(parseFloat|toFixed)\s*\(/, msg: "Uang wajib BigInt Rupiah, tanpa float/toFixed (04 DON'T #1).", skip: !isServer },
  { re: /\bNumber\s*\(\s*[^)]*(price|amount|total|balance|harga|saldo)/i, msg: "Jangan ubah nilai uang ke Number; tetap BigInt (04 DON'T #1).", skip: !isServer },
];

const lines = readFileSync(file, "utf8").split(/\r?\n/);
const hits = [];
lines.forEach((line, i) => {
  if (/design-allow:/.test(line)) return;
  for (const r of rules) {
    if (r.skip) continue;
    if (r.re.test(line) && !(r.allow && r.allow.test(line))) {
      hits.push(`  ${rel}:${i + 1}  ${r.msg}\n      > ${line.trim().slice(0, 140)}`);
    }
  }
});

if (hits.length) {
  process.stderr.write(
    `DESIGN GUARD: ${hits.length} pelanggaran di file yang baru kamu tulis. Perbaiki SEKARANG sebelum lanjut, ` +
      `jangan dihapus aturannya. Jika memang perlu pengecualian, tambahkan komentar "design-allow: <alasan>" di baris itu ` +
      `dan catat di 13_DECISIONS_AND_OPEN_ITEMS.md.\n${hits.slice(0, 15).join("\n")}\n`,
  );
  process.exit(2);
}
process.exit(0);
