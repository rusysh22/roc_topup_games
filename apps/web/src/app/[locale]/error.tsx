"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { createTranslator } from "@/i18n";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";

/**
 * Error boundary segmen `[locale]` — 04 DO #12 (setiap layar menangani error).
 * Teks dari kamus i18n; locale dibaca dari segmen pertama URL.
 */
export default function LocaleError({ reset }: { error: Error; reset: () => void }) {
  const pathname = usePathname() ?? "/";
  const first = pathname.split("/").filter(Boolean)[0];
  const locale = isLocale(first) ? first : DEFAULT_LOCALE;
  const t = createTranslator(locale);

  return (
    <div className="min-h-dvh bg-void text-bone">
      <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col justify-center px-5">
        <h1 className="text-[22px] leading-[30px] font-bold">{t("common.error")}</h1>
        <p className="mt-2 text-[15px] leading-6 text-fog">{t("common.errorMessage")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="min-h-[44px] rounded-sm bg-volt px-5 text-[15px] font-semibold text-volt-ink"
          >
            {t("common.retry")}
          </button>
          <Link
            href={`/${locale}`}
            className="min-h-[44px] rounded-sm border border-steel px-5 text-[15px] leading-[44px] text-fog"
          >
            {t("common.backHome")}
          </Link>
        </div>
      </main>
    </div>
  );
}
