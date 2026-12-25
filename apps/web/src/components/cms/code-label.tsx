import { codeEntry, type CodeDomain, type CodeTone } from "@/i18n/codes";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";

/**
 * Isi warna PENUH + teks kontras (feedback klien: label status jangan samar). Teks gelap di
 * atas warna terang (tema gelap) dan teks terang di atas warna pekat (tema terang) — keduanya
 * lewat `text-void`, yang membalik sesuai tema. Dipakai juga status bar form (FormPage).
 */
export const CODE_FILL: Record<CodeTone, string> = {
  volt: "border-volt bg-volt text-volt-ink",
  peach: "border-peach bg-peach text-void",
  bone: "border-bone bg-bone text-void",
  fog: "border-fog bg-fog text-void",
  success: "border-success bg-success text-void",
  warning: "border-warning bg-warning text-void",
  info: "border-info bg-info text-void",
  teal: "border-teal bg-teal text-void",
  orange: "border-orange bg-orange text-void",
  pink: "border-pink bg-pink text-void",
  gold: "border-gold bg-gold text-void",
};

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
        "t-micro inline-flex items-center gap-1.5 rounded-xs border px-2 py-[3px] font-bold whitespace-nowrap",
        CODE_FILL[entry.tone],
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
