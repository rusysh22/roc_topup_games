import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Pengganti "·" / "—" (feedback klien R9, pilihan A + B + garis tipis):
 * - `MetaRow`: deretan info berikon, tiap item dipisah garis vertikal 1px (bukan karakter).
 * - `PriceChip`: harga sebagai chip kotak bertepi tipis (opsi B).
 */
export function MetaRow({
  children,
  className,
  gap = "md",
}: {
  children: ReactNode;
  className?: string;
  gap?: "sm" | "md";
}) {
  return (
    <span
      className={cx(
        "flex flex-wrap items-center gap-y-1",
        gap === "sm"
          ? "[&>*+*]:ml-2 [&>*+*]:border-l [&>*+*]:border-steel [&>*+*]:pl-2"
          : "[&>*+*]:ml-3 [&>*+*]:border-l [&>*+*]:border-steel [&>*+*]:pl-3",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function MetaItem({
  icon,
  children,
  className,
}: {
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cx("inline-flex min-w-0 items-center gap-1.5", className)}>
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      ) : null}
      {children}
    </span>
  );
}

const CHIP_TONE = {
  success: "border-success/50 bg-success-tint text-success",
  volt: "border-volt/50 bg-volt-tint text-volt",
  gold: "border-gold/50 bg-gold-tint text-gold",
  info: "border-info/50 bg-info-tint text-info",
  neutral: "border-steel bg-graphite text-bone",
} as const;

export function PriceChip({
  children,
  tone = "success",
  size = "sm",
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof CHIP_TONE;
  size?: "xs" | "sm";
  className?: string;
}) {
  return (
    <span
      className={cx(
        "num inline-flex items-center border font-semibold whitespace-nowrap",
        size === "xs" ? "px-1.5 text-[11px] leading-[18px]" : "px-2 text-[12px] leading-5",
        CHIP_TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
