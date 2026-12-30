"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { createTranslator, type Locale } from "@/i18n";
import { contentLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";

import type { PublicPromoChip } from "./checkout";

/**
 * Kode promo publik: satu baris saja; sisanya dibuka lewat tombol "+N lainnya". Jumlah yang muat
 * diukur dari lebar sebenarnya, jadi tombol hanya ada bila memang ada kode yang tersembunyi.
 */
export function PromoChips({
  promos,
  locale,
  onPick,
}: {
  promos: PublicPromoChip[];
  locale: Locale;
  onPick: (code: string) => void;
}) {
  const t = createTranslator(locale);
  const ref = useRef<HTMLUListElement>(null);
  const [fit, setFit] = useState(promos.length);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const items = [...el.children] as HTMLElement[];
      const top = items[0]?.offsetTop ?? 0;
      setFit(items.filter((i) => i.offsetTop === top).length);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [promos.length]);

  const hidden = promos.length - fit;
  return (
    <div className="mt-2.5" data-testid="promo-chips">
      <p className="mb-1.5 text-[12px] text-fog">{t("checkout.promo.publicTitle")}</p>
      <div className="flex items-start gap-2">
        <ul
          ref={ref}
          className={cx("flex min-w-0 flex-1 flex-wrap gap-2", !open && "h-8 overflow-hidden")}
        >
          {promos.map((p, i) => (
            <li key={p.code} className={cx("max-w-full", !open && i >= fit && "invisible")}>
              <button
                type="button"
                data-testid={`promo-chip-${p.code}`}
                onClick={() => onPick(p.code)}
                className="h-8 max-w-full truncate border border-steel bg-carbon px-2.5 font-mono text-[12px] font-semibold text-bone transition-colors duration-[140ms] hover:border-volt hover:text-volt"
                title={p.description[contentLocale(locale)]}
              >
                {p.code}
              </button>
            </li>
          ))}
        </ul>
        {hidden > 0 || open ? (
          <button
            type="button"
            data-testid="promo-chips-more"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-8 flex-none items-center gap-1 text-[12px] font-semibold text-volt hover:underline"
          >
            {open ? t("checkout.promo.less") : t("checkout.promo.more", { count: hidden })}
            <ChevronDown
              size={14}
              strokeWidth={1.75}
              aria-hidden="true"
              className={cx("transition-transform duration-[140ms]", open && "rotate-180")}
            />
          </button>
        ) : null}
      </div>
    </div>
  );
}
