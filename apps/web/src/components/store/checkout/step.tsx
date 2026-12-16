import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * Satu langkah checkout — mockup `.step`. Saat lengkap garis kiri volt mengisi dari atas ke
 * bawah (C2, 220ms ease-snap); nomor 28px jadi kotak volt; ikon centang + "Lengkap" muncul scale 0.6→1.
 * `aside` = teks kanan pengganti tanda lengkap (mis. "Opsional" pada promo).
 */
export function Step({
  id,
  n,
  title,
  done,
  doneLabel,
  aside,
  highlight = false,
  children,
}: {
  id: string;
  n: number;
  title: string;
  done: boolean;
  doneLabel: string;
  aside?: ReactNode;
  /** Kedip sekali saat dituju dari daftar "Lengkapi dulu" (C13). */
  highlight?: boolean;
  children: ReactNode;
}) {
  const headingId = `${id}-title`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="relative scroll-mt-28 border-l-2 border-steel pt-1 pb-7 pl-6 max-[600px]:pl-4"
    >
      {/* C2 — garis volt mengisi dari atas ke bawah di atas garis steel. */}
      <span
        aria-hidden="true"
        className={cx(
          "absolute top-0 -left-0.5 h-full w-0.5 origin-top bg-volt transition-transform duration-[220ms] ease-[var(--ease-snap)]",
          done ? "scale-y-100" : "scale-y-0",
        )}
      />
      <div className="mb-4 flex items-center gap-3">
        <span
          aria-hidden="true"
          className={cx(
            "grid size-7 flex-none place-items-center border text-[14px] font-bold transition-colors duration-[220ms]",
            done ? "border-volt bg-volt text-volt-ink" : "border-steel bg-graphite",
          )}
        >
          {n}
        </span>
        <h2
          id={headingId}
          className={cx(
            "text-[20px] leading-7 font-semibold tracking-[-0.01em]",
            highlight && "animate-[blink_220ms_2]",
          )}
        >
          {title}
        </h2>
        {aside ? (
          <span className="ml-auto text-[13px] leading-5 text-fog">{aside}</span>
        ) : done ? (
          <span className="ml-auto flex items-center gap-1.5 text-[13px] leading-5 text-volt animate-[pop-in_var(--dur-base)_var(--ease-snap)]">
            <Check size={16} strokeWidth={2} aria-hidden="true" />
            {doneLabel}
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}
