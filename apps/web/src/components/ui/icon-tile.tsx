import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/** Ikon satu pola (D-060): ungu. Pengecualian hanya emas = poin dan merah = hapus. */
export type IconTone = "volt" | "gold" | "danger";

const TONE_TILE: Record<IconTone, string> = {
  volt: "bg-volt-tint text-volt",
  gold: "bg-gold-tint text-gold",
  danger: "bg-danger-tint text-danger",
};

/** Status hanya dua warna: hijau = aktif/beres, merah = nonaktif/belum. */
const TONE_CHIP = {
  success: "border-success/50 bg-success-tint text-success",
  danger: "border-danger/50 bg-danger-tint text-danger",
} as const;

/** Kotak ikon berwarna (chamfer kecil di sudut kanan atas, bukan pill). */
export function IconTile({
  tone = "volt",
  children,
  className,
  size = "md",
}: {
  tone?: IconTone;
  children: ReactNode;
  className?: string;
  /** sm = 28px (baris dialog/ringkasan), md = 36px. */
  size?: "sm" | "md";
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid shrink-0 place-items-center",
        size === "sm"
          ? "size-7 [&>svg]:size-[15px] [clip-path:polygon(0_0,calc(100%-6px)_0,100%_6px,100%_100%,0_100%)]"
          : "size-9 [&>svg]:size-[18px] [clip-path:polygon(0_0,calc(100%-7px)_0,100%_7px,100%_100%,0_100%)]",
        TONE_TILE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Chip status kotak (tanpa pill): titik + teks. */
export function StateChip({
  tone,
  children,
  dot = true,
}: {
  tone: keyof typeof TONE_CHIP;
  children: ReactNode;
  dot?: boolean;
}) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-1.5 border px-2 text-[12px] leading-none font-semibold",
        TONE_CHIP[tone],
      )}
    >
      {dot ? <span aria-hidden="true" className="inline-block size-1.5 bg-current" /> : null}
      {children}
    </span>
  );
}
