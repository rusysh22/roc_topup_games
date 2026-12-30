import Link from "next/link";
import { locale as rootLocale } from "next/root-params";

import { createTranslator } from "@/i18n";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";

/**
 * 404 di dalam segmen bahasa (dipicu `notFound()` dari halaman, mis. produk tidak ada).
 * Bahasa dibaca dari root param `[locale]`, jadi `/en/...` menampilkan teks Inggris.
 */
export default async function LocaleNotFound() {
  const value = await rootLocale();
  const locale = isLocale(value) ? value : DEFAULT_LOCALE;
  const t = createTranslator(locale);

  return (
    <div className="min-h-dvh bg-void text-bone">
      <main className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col justify-center px-5">
        <h1 className="text-[22px] leading-[30px] font-bold">{t("notFound.title")}</h1>
        <p className="mt-2 text-[15px] leading-6 text-fog">{t("notFound.message")}</p>
        <Link
          href={`/${locale}`}
          className="mt-6 min-h-[44px] w-fit rounded-sm bg-volt px-5 text-[15px] leading-[44px] font-semibold text-volt-ink"
        >
          {t("common.backHome")}
        </Link>
      </main>
    </div>
  );
}
