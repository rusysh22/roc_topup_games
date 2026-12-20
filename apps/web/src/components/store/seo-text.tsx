"use client";

import { useState } from "react";

import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";

/** HOME-08: Teks SEO beranda, 3 baris terlipat + tombol "Baca selengkapnya". */
export function SeoText({ text, locale }: { text: string; locale: Locale }) {
  const t = createTranslator(locale);
  const [open, setOpen] = useState(false);

  return (
    <section aria-label={t("home.seoLabel")} className="mt-10 border-t border-steel pt-6">
      <p className={cx("text-[13px] leading-6 text-fog", !open && "line-clamp-3")}>{text}</p>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mt-2 text-[13px] font-semibold text-volt transition-colors hover:text-bone"
      >
        {open ? t("home.seoLess") : t("home.seoMore")}
      </button>
    </section>
  );
}
