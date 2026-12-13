import type { Route } from "next";

/**
 * State ListPage di URL (09 §2.1): `q`, `page`, `group`, dan facet `f_<key>`.
 * Fungsi murni — dipakai server component & tes.
 */
export type ListParams = {
  q?: string;
  page?: number;
  group?: string;
  filters: Record<string, string>;
};

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function readListParams(raw: Raw): ListParams {
  const filters: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    const v = first(value);
    if (key.startsWith("f_") && v) filters[key.slice(2)] = v.slice(0, 100);
  }
  const page = Number.parseInt(first(raw.page) ?? "1", 10);
  return {
    q: first(raw.q)?.slice(0, 80) || undefined,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    group: first(raw.group) || undefined,
    filters,
  };
}

export function listHref(
  base: string,
  params: ListParams,
  change: {
    q?: string | null;
    page?: number | null;
    group?: string | null;
    filter?: [string, string | null];
  },
): Route {
  const next: ListParams = { ...params, filters: { ...params.filters } };
  if (change.q !== undefined) next.q = change.q ?? undefined;
  if (change.group !== undefined) next.group = change.group ?? undefined;
  if (change.filter) {
    const [key, value] = change.filter;
    if (value === null) delete next.filters[key];
    else next.filters[key] = value;
  }
  // Ganti filter/cari/grup → kembali ke halaman 1.
  next.page =
    change.page !== undefined
      ? (change.page ?? undefined)
      : change.filter || change.q !== undefined || change.group !== undefined
        ? undefined
        : params.page;

  const sp = new URLSearchParams();
  if (next.q) sp.set("q", next.q);
  for (const [k, v] of Object.entries(next.filters)) sp.set(`f_${k}`, v);
  if (next.group) sp.set("group", next.group);
  if (next.page && next.page > 1) sp.set("page", String(next.page));
  const qs = sp.toString();
  return (qs ? `${base}?${qs}` : base) as Route;
}

/** CSV aman formula (09 §2.1): sel diawali = + - @ tab CR diberi awalan apostrof. */
export function csvCell(value: string | number | bigint | boolean | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(
  header: string[],
  rows: (string | number | bigint | boolean | null | undefined)[][],
): string {
  // BOM agar Excel membaca UTF-8 dengan benar.
  return "﻿" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
