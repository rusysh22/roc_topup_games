import { cx } from "@/lib/cx";

/** Bendera negara dari flag-icons (CSS di layout). `iso` = kode 2 huruf, mis. "ID". */
export function Flag({ iso, className }: { iso: string; className?: string }) {
  const code = iso.trim().toLowerCase();
  if (!/^[a-z]{2}$/.test(code)) return null;
  return (
    <span
      aria-hidden="true"
      className={cx("fi flex-none shadow-[0_0_0_1px_var(--steel)]", `fi-${code}`, className)}
    />
  );
}

/** Nama negara terlokalisasi (Intl), fallback ke kode. */
export function regionName(iso: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(iso.toUpperCase()) ?? iso;
  } catch {
    return iso;
  }
}
