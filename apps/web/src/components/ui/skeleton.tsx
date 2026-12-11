import { cx } from "@/lib/cx";

/**
 * Skeleton — 07 §7, G7: blok graphite dengan sapuan cahaya tipis (mati saat reduced motion).
 * Ukuran ditentukan pemanggil lewat className, mis. `h-4 w-32` atau `aspect-[3/4]`.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("skeleton rounded-xs", className)} />;
}
