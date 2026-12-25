import { cx } from "@/lib/cx";

/** Label kotak logo sampai logo resmi diunggah (Batch 05): kata pertama nama, maks 5 huruf. */
export function logoText(name: string): string {
  const word = (name.split(/\s+/)[0] ?? "").toUpperCase();
  return word.length > 5 ? word.slice(0, 4) : word;
}

const SIZE = {
  sm: "h-7 w-[68px] px-1.5 py-1 text-[10px]",
  md: "h-10 w-24 px-2.5 py-1.5 text-[12px]",
} as const;

/**
 * Kotak logo metode bayar (feedback klien Maple): ukuran SERAGAM (rasio 12:5) dengan latar
 * putih + padding, logo `object-contain` di tengah → logo lebar (BCA) maupun persegi (QRIS)
 * tampil proporsional tanpa terpotong/gepeng, terbaca di tema gelap maupun terang.
 * Tanpa logo CMS: nama singkat di kotak yang sama agar barisan tetap rapi.
 */
export function PayLogo({
  name,
  logoUrl,
  size = "sm",
  className,
}: {
  name: string;
  logoUrl?: string | null;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "grid flex-none place-items-center overflow-hidden border border-steel",
        logoUrl ? "bg-white" : "bg-graphite",
        SIZE[size],
        className,
      )}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo metode dari media CMS
        <img src={logoUrl} alt={name} loading="lazy" className="size-full object-contain" />
      ) : (
        <span aria-label={name} className="font-bold tracking-[0.04em] whitespace-nowrap text-bone">
          {logoText(name)}
        </span>
      )}
    </span>
  );
}
