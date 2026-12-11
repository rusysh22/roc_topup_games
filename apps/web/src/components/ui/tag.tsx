import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Tag — 07 §2/§5: label `micro` UPPERCASE bersudut 2px dengan border warna teks.
 * Bukan pill. Maks 1 tag per kartu.
 *  peach: promo/flash sale/diskon · volt: aktif/termurah · fog: info netral · solid: di atas gambar
 */
export type TagTone = "peach" | "volt" | "fog" | "bone" | "solid";

const TONE: Record<TagTone, string> = {
  peach: "border border-current text-peach",
  volt: "border border-current text-volt",
  fog: "border border-current text-fog",
  bone: "border border-current text-bone",
  solid: "bg-void text-bone",
};

export function Tag({
  tone = "fog",
  className,
  children,
}: {
  tone?: TagTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cx("t-micro inline-block rounded-xs px-2 py-[3px]", TONE[tone], className)}>
      {children}
    </span>
  );
}
