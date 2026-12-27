import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

/**
 * Pembaca dump `mysqldump` situs lama (D-050). Hanya tabel yang diminta yang dibaca; sisanya
 * dilewati tanpa disimpan. Semua nilai tetap teks (uang tidak pernah lewat float).
 */
export type LegacyRow = Record<string, string | null>;
export type LegacyTables = Record<string, LegacyRow[]>;

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", "0": "\0", Z: "\x1a" };

/** Urai bagian `(…),(…);` dari satu pernyataan INSERT. */
export function parseInsertValues(sql: string, start = 0): (string | null)[][] {
  const rows: (string | null)[][] = [];
  let row: (string | null)[] | null = null;
  let i = start;
  while (i < sql.length) {
    const ch = sql[i]!;
    if (!row) {
      if (ch === "(") row = [];
      i++;
      continue;
    }
    if (ch === ")") {
      rows.push(row);
      row = null;
      i++;
    } else if (ch === "," || ch === " " || ch === "\n" || ch === "\r") {
      i++;
    } else if (ch === "'") {
      let out = "";
      let from = ++i;
      for (;;) {
        if (i >= sql.length) throw new Error("Dump rusak: teks tidak ditutup");
        const c = sql[i]!;
        if (c === "\\") {
          const next = sql[i + 1] ?? "";
          out += sql.slice(from, i) + (ESCAPES[next] ?? next);
          i += 2;
          from = i;
        } else if (c === "'") {
          if (sql[i + 1] === "'") {
            out += sql.slice(from, i + 1);
            i += 2;
            from = i;
          } else {
            out += sql.slice(from, i++);
            break;
          }
        } else i++;
      }
      row.push(out);
    } else {
      const from = i;
      while (i < sql.length && sql[i] !== "," && sql[i] !== ")") i++;
      const raw = sql.slice(from, i).trim();
      row.push(raw === "NULL" ? null : raw);
    }
  }
  if (row) throw new Error("Dump rusak: baris tidak ditutup");
  return rows;
}

/** Baca tabel terpilih dari baris-baris dump. */
export async function readLegacyDumpLines(
  lines: AsyncIterable<string> | Iterable<string>,
  wanted: readonly string[],
): Promise<LegacyTables> {
  const tables: LegacyTables = Object.fromEntries(wanted.map((t) => [t, []]));
  const columns = new Map<string, string[]>();
  let creating: string[] | null = null;
  let insert: { table: string; parts: string[] } | null = null;

  for await (const line of lines) {
    if (insert) {
      insert.parts.push(line);
    } else {
      const create = /^CREATE TABLE `(.+?)`/.exec(line);
      if (create) {
        creating = [];
        columns.set(create[1]!, creating);
        continue;
      }
      if (creating) {
        const col = /^\s+`(.+?)` /.exec(line);
        if (col) creating.push(col[1]!);
        else if (line.startsWith(")")) creating = null;
        continue;
      }
      const head = /^INSERT INTO `(.+?)`/.exec(line);
      if (!head || !(head[1]! in tables)) continue;
      insert = { table: head[1]!, parts: [line] };
    }
    if (!line.trimEnd().endsWith(";")) continue;

    const { table, parts } = insert;
    insert = null;
    const sql = parts.join("\n");
    const at = sql.indexOf("VALUES");
    const listed = /^INSERT INTO `.+?` \((.+?)\) VALUES/.exec(sql);
    const cols = listed
      ? listed[1]!.split(",").map((c) => c.trim().replace(/`/g, ""))
      : columns.get(table);
    if (!cols || at < 0) throw new Error(`Dump rusak: kolom tabel ${table} tidak dikenal`);
    for (const values of parseInsertValues(sql, at + 6)) {
      if (values.length !== cols.length)
        throw new Error(`Dump rusak: jumlah kolom tabel ${table} tidak cocok`);
      tables[table]!.push(Object.fromEntries(cols.map((c, i) => [c, values[i]!])));
    }
  }
  if (insert) throw new Error("Dump terpotong di tengah INSERT");
  return tables;
}

export function readLegacyDump(file: string, wanted: readonly string[]): Promise<LegacyTables> {
  const input = createReadStream(file, { encoding: "utf8" });
  return readLegacyDumpLines(createInterface({ input, crlfDelay: Infinity }), wanted);
}
