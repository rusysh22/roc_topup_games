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
  current = false,
  currentLabel,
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
  /** Langkah berikutnya yang harus dilengkapi: latar solid + garis & nomor volt (feedback Maple). */
  current?: boolean;
  /** Label kecil "Langkah berikutnya" di sisi kanan judul saat `current`. */
  currentLabel?: string;
  children: ReactNode;
}) {
  const headingId = `${id}-title`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      aria-current={current ? "step" : undefined}
      data-current={current || undefined}
      className={cx(
        "relative scroll-mt-28 border-l-2 pt-1 pb-7 pl-6 transition-colors duration-[220ms] max-[600px]:pl-4",
        current
          ? "-mx-px mb-3 border-volt bg-volt-tint pt-4 pr-5 max-[600px]:pr-3"
          : "border-steel",
      )}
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
            done || current ? "border-volt bg-volt text-volt-ink" : "border-steel bg-graphite",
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
        {current && !done && currentLabel ? (
          <span className="ml-auto bg-volt px-2 py-0.5 text-[12px] leading-5 font-semibold text-volt-ink">
            {currentLabel}
          </span>
        ) : aside ? (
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
