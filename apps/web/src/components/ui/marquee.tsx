"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Pita berjalan tanpa putus (feedback klien Maple) — dipakai footer kanal bayar, kode promo,
 * dan terlaris. Isi diulang sampai `minItems` agar satu putaran selalu lebih lebar dari layar
 * (hingga ±2560px), lalu digandakan sekali; animasi bergeser -50% sehingga sambungannya mulus.
 *
 * - `reverse` = kiri → kanan (default kanan → kiri).
 * - Berhenti saat hover/fokus. Reduced motion: diam, membungkus, tanpa ulangan.
 * - Ulangan & salinan `aria-hidden` + tombol/tautan di dalamnya `tabIndex=-1`: pembaca layar &
 *   Tab hanya melihat satu set asli, tetapi SEMUA kartu tetap bisa diklik/ketuk. (R12: dulu
 *   salinan diberi `inert`, sehingga kebanyakan kartu yang tampil tidak bisa diklik.)
 */
export function Marquee({
  items,
  minItems,
  secondsPerItem = 3,
  reverse = false,
  label,
  className,
  itemClassName,
  testId,
}: {
  /** Elemen isi (satu per item). */
  items: ReadonlyArray<{ key: string; node: ReactNode }>;
  minItems: number;
  secondsPerItem?: number;
  reverse?: boolean;
  label?: string;
  className?: string;
  itemClassName?: string;
  testId?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current
      ?.querySelectorAll<HTMLElement>(
        "[data-marquee-copy] a, [data-marquee-copy] button, [data-marquee-copy] [tabindex]",
      )
      .forEach((el) => (el.tabIndex = -1));
  });
  if (items.length === 0) return null;
  const reps = Math.max(1, Math.ceil(minItems / items.length));
  const reel = Array.from({ length: reps }).flatMap((_, r) =>
    items.map((it) => ({ ...it, rep: r > 0, id: `${r}-${it.key}` })),
  );
  const style = { "--marquee-duration": `${reel.length * secondsPerItem}s` } as CSSProperties;

  return (
    <div
      ref={root}
      data-marquee
      className={cx("marquee", reverse && "marquee-reverse", className)}
      style={style}
      data-testid={testId}
    >
      <div className="marquee-track">
        <ul aria-label={label} className="flex">
          {reel.map(({ id, node, rep }) => (
            <li
              key={id}
              className={cx("shrink-0", itemClassName, rep && "marquee-rep")}
              aria-hidden={rep || undefined}
              data-marquee-copy={rep || undefined}
            >
              {node}
            </li>
          ))}
        </ul>
        <ul className="marquee-dup flex" aria-hidden="true" data-marquee-copy>
          {reel.map(({ id, node }) => (
            <li key={`dup-${id}`} className={cx("shrink-0", itemClassName)}>
              {node}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
