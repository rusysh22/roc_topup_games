import type { ReactNode } from "react";

/**
 * Daftar batang satu warna untuk membandingkan besaran (halaman teratas, asal, jenis serangan).
 * Angka selalu tertulis, jadi batangnya hanya alat bantu lihat.
 */
export function BarList({
  label,
  rows,
  empty,
}: {
  label: string;
  rows: readonly { key: string; name: ReactNode; value: number; text: string; note?: string }[];
  empty: string;
}) {
  if (rows.length === 0) return <p className="text-[13px] text-fog">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={label} className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="text-[13px]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 [overflow-wrap:anywhere]">{r.name}</span>
            <span className="num shrink-0 font-semibold">
              {r.text}
              {r.note ? <span className="ml-2 font-normal text-fog">{r.note}</span> : null}
            </span>
          </div>
          <div className="mt-1.5 h-2 bg-graphite" aria-hidden="true">
            <div
              className="h-full rounded-r-xs bg-volt"
              style={{ width: `${Math.min(100, (r.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
