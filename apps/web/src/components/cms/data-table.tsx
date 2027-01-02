import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

export type DataColumn<R> = {
  key: string;
  label: string;
  cell: (row: R) => ReactNode;
  align?: "right";
  /** Boleh turun baris (teks panjang). Bawaan: satu baris, kecuali di tampilan kartu. */
  wrap?: boolean;
  /** Isi berupa form/aksi: di tampilan kartu memakai lebar penuh, tanpa label. */
  block?: boolean;
  /** Isi baris total. */
  total?: ReactNode;
};

/**
 * DataTable (D-072): satu tabel untuk semua layar CMS di luar ListPage (rincian, laporan,
 * antrean persetujuan). Wadah sempit → tiap baris menjadi kartu (`.cms-table`, globals.css).
 * Peran ARIA ditulis eksplisit karena `display: block` menghapus arti tabel di pembaca layar.
 */
export function DataTable<R>({
  label,
  columns,
  rows,
  rowKey,
  rowProps,
  empty,
  totalLabel,
  className,
}: {
  /** Nama tabel untuk pembaca layar. */
  label: string;
  columns: readonly DataColumn<R>[];
  rows: readonly R[];
  rowKey: (row: R) => string;
  rowProps?: (row: R) => Record<`data-${string}`, string | undefined>;
  empty: string;
  totalLabel?: string;
  className?: string;
}) {
  if (rows.length === 0) return <p className="text-[13px] text-fog">{empty}</p>;
  const hasTotal = Boolean(totalLabel) && columns.some((c) => c.total !== undefined);
  return (
    <div className={cx("cms-table-wrap", className)} tabIndex={0} role="region" aria-label={label}>
      <table role="table" aria-label={label} className="cms-table">
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((c) => (
              <th key={c.key} role="columnheader" scope="col" data-align={c.align}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={rowKey(row)} role="row" {...rowProps?.(row)}>
              {columns.map((c, i) => (
                <td
                  key={c.key}
                  role="cell"
                  data-label={c.label}
                  data-align={c.align}
                  data-primary={i === 0 ? "" : undefined}
                  data-block={c.block ? "" : undefined}
                  className={cx(!c.wrap && !c.block && "whitespace-nowrap")}
                >
                  <div className="cms-cell">{c.cell(row)}</div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {hasTotal ? (
          <tfoot role="rowgroup">
            <tr role="row">
              <th role="rowheader" scope="row">
                {totalLabel}
              </th>
              {columns.slice(1).map((c) => (
                <td key={c.key} role="cell" data-label={c.label} data-align={c.align}>
                  <div className="cms-cell">{c.total}</div>
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
