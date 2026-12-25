import { codeEntry, type CodeDomain } from "@/i18n/codes";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";

/** Latar tint solid + teks & garis tepi sewarna (D-044): status terbaca sekilas di tabel padat. */
const TONE = {
  volt: "border-volt/40 bg-volt-tint text-volt",
  peach: "border-peach/40 bg-peach-tint text-peach",
  bone: "border-steel bg-graphite text-bone",
  fog: "border-steel bg-graphite text-fog",
  success: "border-success/40 bg-success-tint text-success",
  warning: "border-warning/40 bg-warning-tint text-warning",
  info: "border-info/40 bg-info-tint text-info",
} as const;

/**
 * Label kode/enum — 09 §2.5 & §6 (`<CodeBadge domain code />` di spesifikasi; dinamai
 * `CodeLabel` karena `CodeBadge` sudah dipakai untuk kode VA/invoice yang bisa disalin).
 * Persegi bersudut 2px dengan border warna teks; "menunggu" memakai titik berdenyut.
 * Nama teknis hanya di tooltip.
 */
export function CodeLabel({
  domain,
  code,
  locale,
  className,
}: {
  domain: CodeDomain;
  code: string;
  locale: Locale;
  className?: string;
}) {
  const entry = codeEntry(domain, code);
  const help = entry.help[contentLocale(locale)];
  return (
    <span
      title={help ? `${help} · ${code}` : code}
      className={cx(
        "t-micro inline-flex items-center gap-1.5 rounded-xs border px-2 py-[3px] whitespace-nowrap",
        TONE[entry.tone],
        className,
      )}
    >
      {entry.pulse ? (
        <span
          aria-hidden="true"
          className="size-1.5 bg-current animate-[pulse_1.4s_ease-in-out_infinite]"
        />
      ) : null}
      {entry.label[contentLocale(locale)]}
    </span>
  );
}
