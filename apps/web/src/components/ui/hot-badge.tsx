import { Flame } from "lucide-react";

import { cx } from "@/lib/cx";

/** Badge kotak "laris": ikon api + kilauan berkala (`.hot-badge` di globals.css). */
export function HotBadge({ label, className }: { label: string; className?: string }) {
  return (
    <span
      data-testid="hot-badge"
      className={cx(
        "hot-badge num inline-flex items-center gap-1 overflow-hidden bg-[var(--flame)] px-1.5 py-0.5 text-[12px] leading-4 font-bold whitespace-nowrap text-white",
        className,
      )}
    >
      <Flame size={12} strokeWidth={2.25} aria-hidden="true" className="shrink-0 fill-current" />
      {label}
    </span>
  );
}
