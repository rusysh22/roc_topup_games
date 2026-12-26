"use client";

import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

import { createTranslator, type MessageKey } from "@/i18n";
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, LOCALES, type Locale } from "@/i18n/config";
import { Flag } from "@/components/ui/flag";
import { MetaRow } from "@/components/ui/meta";
import { PickerMenu } from "@/components/ui/picker-menu";
import { cx } from "@/lib/cx";

/**
 * Simpan pilihan bahasa agar kunjungan berikutnya ke `/` tetap memakai bahasa ini
 * (I18N-01: cookie → Accept-Language → id). Ditulis di luar komponen supaya
 * aturan `react-hooks/immutability` tidak perlu dikecualikan.
 */
const LANGUAGE_NAME = {
  id: "common.indonesian",
  en: "common.english",
  ko: "common.korean",
} as const satisfies Record<Locale, MessageKey>;

const SWITCH_TO = {
  id: "common.toIndonesian",
  en: "common.toEnglish",
  ko: "common.toKorean",
} as const satisfies Record<Locale, MessageKey>;

/** Bendera per bahasa (bahasa ≠ negara, tapi ini ikon yang paling dikenali pembeli). */
export const LOCALE_FLAG = { id: "id", en: "gb", ko: "kr" } as const satisfies Record<
  Locale,
  string
>;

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
 * Pemilih bahasa ID | EN | KO — tampilan mockup `.lang` (border steel; aktif = teks bone di
 * latar graphite). Pindah bahasa mempertahankan halaman & query (I18N-02); root layout
 * berbeda per locale sehingga Next memuat ulang penuh dan `<html lang>` ikut berganti.
 */
export function LanguageSwitcher({
  locale,
  locales = LOCALES,
}: {
  locale: Locale;
  /** CMS memakai `["id", "en"]` (CMS tidak punya bahasa Korea). */
  locales?: readonly Locale[];
}) {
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
      {locales.map((code) => {
        const active = code === locale;
        const label = active ? t(LANGUAGE_NAME[code]) : t(SWITCH_TO[code]);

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
              "inline-flex min-h-8 items-center gap-1.5 px-2.5 text-[13px] uppercase transition-colors duration-[140ms]",
              active ? "bg-graphite text-bone" : "text-fog hover:text-bone",
              isPending && "opacity-60",
            )}
          >
            <Flag iso={LOCALE_FLAG[code]} className={cx("h-3 w-4", !active && "opacity-70")} />
            {code}
          </button>
        );
      })}
    </div>
  );
}

/** Header desktop (feedback klien Maple): satu tombol berisi kode bahasa aktif → dropdown/hover. */
export function LanguageMenu({
  locale,
  locales = LOCALES,
}: {
  locale: Locale;
  /** CMS memakai `["id", "en"]`. */
  locales?: readonly Locale[];
}) {
  const t = createTranslator(locale);
  const pathname = usePathname();
  const router = useRouter();
  const [, startTransition] = useTransition();
  return (
    <PickerMenu
      label={t("common.language")}
      value={locale}
      testId="language-menu"
      onChange={(target) => {
        if (target === locale) return;
        writeLocaleCookie(target);
        const nextPath = `${swapLocaleInPath(pathname ?? "/", target)}${window.location.search}`;
        startTransition(() => router.replace(nextPath as Route));
      }}
      options={locales.map((code) => ({
        value: code,
        label: t(LANGUAGE_NAME[code]),
        lang: code,
        short: (
          <span className="inline-flex items-center gap-1.5 uppercase">
            <Flag iso={LOCALE_FLAG[code]} className="h-3 w-4" />
            {code}
          </span>
        ),
        shortText: code.toUpperCase(),
        icon: <Flag iso={LOCALE_FLAG[code]} className="h-3.5 w-5" />,
      }))}
    />
  );
}

/** Nama bahasa dalam bahasanya sendiri (endonim) — sama di semua locale. */
const ENDONYM = { id: "Bahasa Indonesia", en: "English", ko: "한국어" } as const satisfies Record<
  Locale,
  string
>;

/** Halaman Pengaturan akun: kartu bahasa dengan bendera besar & tanda aktif. */
export function LanguageCards({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <div
      role="radiogroup"
      aria-label={t("common.language")}
      className="grid grid-cols-3 gap-2.5 max-[600px]:grid-cols-1"
    >
      {LOCALES.map((code) => {
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={active}
            lang={code}
            disabled={isPending}
            onClick={() => {
              if (active) return;
              writeLocaleCookie(code);
              const next = `${swapLocaleInPath(pathname ?? "/", code)}${window.location.search}`;
              startTransition(() => router.replace(next as Route));
            }}
            className={cx(
              "group relative flex items-center gap-3 border p-3 text-left transition-colors duration-[140ms]",
              active
                ? "border-success bg-success-tint"
                : "border-steel bg-graphite/40 hover:border-ash",
              isPending && "opacity-60",
            )}
          >
            <Flag iso={LOCALE_FLAG[code]} className="h-6 w-8 max-[600px]:h-5 max-[600px]:w-7" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{ENDONYM[code]}</span>
              <MetaRow gap="sm" className="text-[12px] text-fog">
                <span className="font-semibold uppercase">{code}</span>
                <span>{t(LANGUAGE_NAME[code])}</span>
              </MetaRow>
            </span>
            <span
              aria-hidden="true"
              className={cx(
                "grid size-5 shrink-0 place-items-center border",
                active ? "border-success bg-success text-void" : "border-steel",
              )}
            >
              {active ? (
                <svg viewBox="0 0 12 12" className="size-3" fill="none">
                  <path d="M2.5 6.2 5 8.5l4.5-5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
