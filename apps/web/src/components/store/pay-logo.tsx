import { Wallet } from "lucide-react";

import { cx } from "@/lib/cx";

import { PayLogoImage } from "./pay-logo-image";

/** Label kotak logo sampai logo resmi diunggah (Batch 05): kata pertama nama, maks 5 huruf. */
export function logoText(name: string): string {
  const word = (name.split(/\s+/)[0] ?? "").toUpperCase();
  return word.length > 5 ? word.slice(0, 4) : word;
}

const SIZE = {
  sm: "h-7 w-[68px] p-0.5 text-[10px]",
  md: "h-9 w-20 p-0.5 text-[12px]",
} as const;

/**
 * Kotak logo metode bayar (feedback klien Maple): ukuran SERAGAM, logo `object-contain` di
 * tengah → logo lebar (BCA) maupun persegi (QRIS) proporsional tanpa terpotong/gepeng.
 * Logo berupa PNG transparan tanpa kotak; di tema gelap, HANYA logo hitam yang
 * diberi tepi & cahaya putih (`PayLogoImage`, D-060).
 * Tanpa logo CMS: nama singkat di kotak yang sama agar barisan tetap rapi.
 */
export function PayLogo({
  name,
  logoUrl,
  size = "sm",
  wallet = false,
  className,
}: {
  name: string;
  logoUrl?: string | null;
  size?: keyof typeof SIZE;
  /** Saldo toko: tanpa logo merek, jadi memakai ikon dompet. */
  wallet?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "grid flex-none place-items-center",
        !logoUrl && "overflow-hidden border border-steel bg-graphite",
        SIZE[size],
        className,
      )}
    >
      {logoUrl ? (
        <PayLogoImage key={logoUrl} src={logoUrl} name={name} />
      ) : wallet ? (
        <Wallet size={16} strokeWidth={1.75} className="text-volt" aria-hidden="true" />
      ) : (
        <span
          aria-label={name}
          className="leading-none font-bold tracking-[0.04em] whitespace-nowrap text-bone"
        >
          {logoText(name)}
        </span>
      )}
    </span>
  );
}
