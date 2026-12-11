"use client";

import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

import { createTranslator } from "@/i18n";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALES, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";

/**
 * Simpan pilihan bahasa agar kunjungan berikutnya ke `/` tetap memakai bahasa ini
 * (I18N-01: cookie → Accept-Language → id). Ditulis di luar komponen supaya
 * aturan `react-hooks/immutability` tidak perlu dikecualikan.
 */
export function writeLocaleCookie(target: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${target}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
}

/** Ganti segmen locale pertama pada path (I18N-02). */
export function swapLocaleInPath(pathname: string, target: Locale): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return `/${target}`;
  segments[0] = target;
  return `/${segments.join("/")}`;
}

/**
 * Pemilih bahasa ID | EN — tampilan mockup `.lang` (border steel; aktif = teks bone di
 * latar graphite). Pindah bahasa mempertahankan halaman & query (I18N-02); root layout
 * berbeda per locale sehingga Next memuat ulang penuh dan `<html lang>` ikut berganti.
 */
export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function change(target: Locale) {
    if (target === locale) return;
    writeLocaleCookie(target);
    // Query dibaca saat klik (bukan useSearchParams) supaya halaman tetap bisa
    // di-render statis tanpa Suspense boundary.
    const nextPath = `${swapLocaleInPath(pathname ?? "/", target)}${window.location.search}`;
    startTransition(() => {
      // Path dibentuk runtime, jadi tidak bisa diperiksa typedRoutes. Cast sempit, bukan `any`.
      router.replace(nextPath as Route);
    });
  }

  return (
    <div role="group" aria-label={t("common.language")} className="flex border border-steel">
      {LOCALES.map((code) => {
        const active = code === locale;
        const label = active
          ? code === "id"
            ? t("common.indonesian")
            : t("common.english")
          : code === "id"
            ? t("common.toIndonesian")
            : t("common.toEnglish");

        return (
          <button
            key={code}
            type="button"
            aria-pressed={active}
            // Nama aksesibel diawali teks yang terlihat ("ID"/"EN") — WCAG 2.5.3 label in name.
            aria-label={`${code.toUpperCase()} — ${label}`}
            title={label}
            disabled={isPending}
            onClick={() => change(code)}
            className={cx(
              "min-h-8 px-2.5 text-[13px] uppercase transition-colors duration-[140ms]",
              active ? "bg-graphite text-bone" : "text-fog hover:text-bone",
              isPending && "opacity-60",
            )}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
