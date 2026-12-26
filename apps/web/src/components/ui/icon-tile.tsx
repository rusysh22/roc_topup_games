import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/** Nada warna untuk ikon & chip (feedback klien R8: jangan monoton ungu). */
export type Tone = "volt" | "teal" | "gold" | "success" | "orange" | "pink" | "info" | "peach";

const TONE_TILE: Record<Tone, string> = {
  volt: "bg-volt-tint text-volt",
  teal: "bg-teal-tint text-teal",
  gold: "bg-gold-tint text-gold",
  success: "bg-success-tint text-success",
  orange: "bg-orange-tint text-orange",
  pink: "bg-pink-tint text-pink",
  info: "bg-info-tint text-info",
  peach: "bg-peach-tint text-peach",
};

const TONE_CHIP: Record<Tone, string> = {
  volt: "border-volt/50 bg-volt-tint text-volt",
  teal: "border-teal/50 bg-teal-tint text-teal",
  gold: "border-gold/50 bg-gold-tint text-gold",
  success: "border-success/50 bg-success-tint text-success",
  orange: "border-orange/50 bg-orange-tint text-orange",
  pink: "border-pink/50 bg-pink-tint text-pink",
  info: "border-info/50 bg-info-tint text-info",
  peach: "border-peach/50 bg-peach-tint text-peach",
};

/** Kotak ikon berwarna (chamfer kecil di sudut kanan atas, bukan pill). */
export function IconTile({
  tone,
  children,
  className,
  size = "md",
}: {
  tone: Tone;
  children: ReactNode;
  className?: string;
  /** sm = 32px (baris dialog/ringkasan), md = 44px (40px di HP). */
  size?: "sm" | "md";
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid shrink-0 place-items-center",
        size === "sm"
          ? "size-8 [clip-path:polygon(0_0,calc(100%-6px)_0,100%_6px,100%_100%,0_100%)]"
          : "size-11 [clip-path:polygon(0_0,calc(100%-8px)_0,100%_8px,100%_100%,0_100%)] max-[600px]:size-10",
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
  tone: Tone;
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
