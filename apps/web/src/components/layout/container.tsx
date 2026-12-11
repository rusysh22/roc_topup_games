import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/** Kontainer 07 §5: maks 1200px, padding 16 (≤600px) / 24. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cx("mx-auto w-full max-w-[1200px] px-4 min-[601px]:px-6", className)}>
      {children}
    </div>
  );
}
