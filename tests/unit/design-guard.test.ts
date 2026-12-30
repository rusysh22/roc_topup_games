import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

/**
 * Guard desain — menegakkan core_docs/07_DESIGN_SYSTEM.md §2 & §9 dan
 * core_docs/11_TEST_AND_ACCEPTANCE.md §1 (baris "Desain").
 *
 * Cermin dari `.claude/hooks/design-guard.mjs`, tetapi berjalan di CI sehingga
 * pelanggaran tidak bergantung pada hook lokal.
 */

export type Rule = {
  id: string;
  re: RegExp;
  message: string;
  /** Pengecualian: bila nama file cocok, aturan dilewati. */
  skip?: (relPath: string) => boolean;
  /** Pengecualian per-baris: bila baris cocok, pelanggaran dilewati. */
  allow?: RegExp;
};

export type Violation = { rule: string; file: string; line: number; text: string };

/** File token/salinan design boleh berisi hex — sumber kebenarannya. */
const isTokenFile = (relPath: string) => /(globals|tokens|motion)\.css$/.test(relPath);
const isUi = (relPath: string) => /\/(components|app)\//.test(relPath);
const isCms = (relPath: string) => /\/cms\//.test(relPath);

export const RULES: Rule[] = [
  {
    id: "no-pill",
    re: /\brounded-full\b/,
    message: "Pill/rounded-full dilarang (07 §2). Hanya avatar & titik radio.",
    allow: /avatar|radio/i,
  },
  {
    id: "no-gradient",
    re: /\bbg-gradient-|\b(linear|radial|conic)-gradient\(/,
    message: "Gradien dekoratif dilarang (07 §2).",
    skip: isTokenFile,
  },
  {
    id: "no-glass",
    re: /\bbackdrop-blur|backdrop-filter/,
    message: "Glassmorphism/backdrop-blur dilarang (07 §2).",
  },
  {
    id: "no-big-shadow",
    re: /\bshadow-(lg|xl|2xl)\b/,
    message: "Shadow besar dilarang (07 §2). Elevasi lewat warna permukaan + border.",
  },
  {
    id: "font-family",
    re: /font-family\s*:(?![^;]*(Inter|Plus Jakarta Sans|Lexend|JetBrains|var\(--font))/i,
    message: "Font hanya Inter / Plus Jakarta Sans / Lexend; JetBrains Mono untuk kode (07 §4).",
    skip: isTokenFile,
  },
  {
    id: "font-utility",
    re: /\bfont-(serif|\[)/,
    message: "Font hanya lewat token (07 §4).",
  },
  {
    id: "no-hex-in-ui",
    re: /#[0-9a-fA-F]{3,8}\b/,
    message: "Hex langsung di komponen dilarang. Pakai token CSS (07 §9).",
    skip: (p) => isTokenFile(p) || !isUi(p),
  },
  {
    id: "palette",
    re: /\b(purple|violet|indigo|fuchsia|pink|blue|sky|amber|yellow|orange)-\d{2,3}\b/,
    message: "Warna di luar palet hijau neon/hitam/putih/peach (07 §3).",
    skip: (p) => !isUi(p) || isCms(p),
  },
  {
    id: "no-emoji",
    re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u,
    message: "Emoji sebagai ikon/teks UI dilarang (07 §2). Pakai lucide-react.",
  },
];

const SCANNED_EXTENSIONS = /\.(tsx?|jsx?|css|mjs)$/;
const SKIPPED_FILES = /\.(test|spec)\.[tj]sx?$/;

/** Periksa isi satu berkas, kembalikan daftar pelanggaran. */
export function scanSource(relPath: string, source: string): Violation[] {
  const violations: Violation[] = [];
  const lines = source.split(/\r?\n/);

  lines.forEach((line, index) => {
    if (/design-allow:/.test(line)) return;
    for (const rule of RULES) {
      if (rule.skip?.(relPath)) continue;
      if (!rule.re.test(line)) continue;
      if (rule.allow?.test(line)) continue;
      violations.push({ rule: rule.id, file: relPath, line: index + 1, text: line.trim() });
    }
  });

  return violations;
}

function walk(dir: string, acc: string[] = []): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return acc;
  }

  for (const entry of entries) {
    if (entry === "node_modules" || entry === ".next" || entry === "generated") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full, acc);
    } else if (SCANNED_EXTENSIONS.test(entry) && !SKIPPED_FILES.test(entry)) {
      acc.push(full);
    }
  }
  return acc;
}

const projectRoot = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
const appFiles = walk(join(projectRoot, "apps"));

function relPathOf(file: string): string {
  return relative(projectRoot, file).split(sep).join("/");
}

describe("design guard — kode aplikasi", () => {
  it("menemukan berkas aplikasi untuk dipindai", () => {
    expect(appFiles.length).toBeGreaterThan(0);
  });

  it("tidak ada pelanggaran 07 §2/§4/§9 di apps/", () => {
    const violations = appFiles.flatMap((file) =>
      scanSource(relPathOf(file), readFileSync(file, "utf8")),
    );

    expect(
      violations.map((v) => `${v.file}:${v.line} [${v.rule}] ${v.text.slice(0, 120)}`),
    ).toEqual([]);
  });
});

describe("design guard — aturan itu sendiri benar-benar menolak", () => {
  const cases: Array<{ rule: string; line: string; file: string }> = [
    {
      rule: "no-pill",
      line: 'className="rounded-full px-4"',
      file: "apps/web/src/components/x.tsx",
    },
    {
      rule: "no-gradient",
      line: 'className="bg-gradient-to-r from-black"',
      file: "apps/web/src/components/x.tsx",
    },
    {
      rule: "no-glass",
      line: 'className="backdrop-blur-sm"',
      file: "apps/web/src/components/x.tsx",
    },
    { rule: "no-big-shadow", line: 'className="shadow-xl"', file: "apps/web/src/components/x.tsx" },
    {
      rule: "no-hex-in-ui",
      line: 'style={{ color: "#39ff7a" }}',
      file: "apps/web/src/components/x.tsx",
    },
    { rule: "palette", line: 'className="text-purple-500"', file: "apps/web/src/components/x.tsx" },
    { rule: "font-utility", line: 'className="font-serif"', file: "apps/web/src/components/x.tsx" },
    { rule: "no-emoji", line: 'const label = "Top up 🎮";', file: "apps/web/src/components/x.tsx" },
    {
      rule: "font-family",
      line: "p { font-family: Arial, sans-serif; }",
      file: "apps/web/src/styles/extra.css",
    },
  ];

  for (const { rule, line, file } of cases) {
    it(`menolak ${rule}`, () => {
      const found = scanSource(file, line);
      expect(found.map((v) => v.rule)).toContain(rule);
    });
  }

  const allowed: Array<{ why: string; line: string; file: string }> = [
    {
      why: "avatar boleh rounded-full",
      line: 'className="avatar rounded-full"',
      file: "apps/web/src/components/x.tsx",
    },
    {
      why: "komentar design-allow",
      line: "// design-allow: garis grid 1px",
      file: "apps/web/src/components/x.tsx",
    },
    {
      why: "hex di file token diperbolehkan",
      line: "--void: #0a0b0a;",
      file: "apps/web/src/styles/globals.css",
    },
    {
      why: "gradien grid di file token",
      line: "linear-gradient(rgba(242,245,239,.03) 1px, transparent 1px)",
      file: "apps/web/src/styles/globals.css",
    },
  ];

  for (const { why, line, file } of allowed) {
    it(`mengizinkan: ${why}`, () => {
      expect(scanSource(file, line)).toEqual([]);
    });
  }
});
