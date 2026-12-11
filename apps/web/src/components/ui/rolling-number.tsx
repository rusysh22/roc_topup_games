"use client";

import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatInteger, formatMoney } from "@/lib/format";

/**
 * RollingNumber — 08 §3 (C8 total checkout, A1 saldo): setiap digit adalah kolom 0–9
 * yang bergulir vertikal ke nilai baru (transform saja). Sel digit lebar tetap 0,62em
 * karena Lexend tidak punya `tnum` (D-013), jadi angka tidak bergeser.
 * Reduced motion: transisi global 1ms → angka langsung berganti.
 * Pembaca layar membaca teks utuh; kolom visual disembunyikan.
 */
type RollingNumberProps = {
  value: bigint | number;
  locale: Locale;
  format?: "money" | "integer";
  /** Durasi gulir, default 400ms (C8). */
  durationMs?: number;
  className?: string;
};

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function RollingNumber({
  value,
  locale,
  format = "integer",
  durationMs = 400,
  className,
}: RollingNumberProps) {
  const text =
    format === "money"
      ? formatMoney(typeof value === "bigint" ? value : BigInt(Math.trunc(value)), locale)
      : formatInteger(value, locale);
  const chars = [...text];

  return (
    <span className={cx("inline-flex whitespace-pre", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex items-start">
        {chars.map((char, index) => {
          // Key dihitung dari kanan supaya kolom satuan tetap kolom yang sama saat panjang berubah.
          const key = chars.length - index;
          const digit = DIGITS.indexOf(char);
          if (digit < 0) {
            return (
              <span key={`s${key}`} className="block h-[1lh]">
                {char}
              </span>
            );
          }
          return (
            <span key={`d${key}`} className="digit-cell relative h-[1lh] overflow-hidden">
              <span
                className="absolute inset-x-0 top-0 flex flex-col transition-transform ease-out"
                style={{
                  transform: `translateY(${-digit * 10}%)`,
                  transitionDuration: `${durationMs}ms`,
                }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="block h-[1lh]">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
