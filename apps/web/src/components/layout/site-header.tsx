"use client";

import { Search, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

import { Container } from "./container";
import { LanguageSwitcher } from "./language-switcher";

/** Logo teks (mockup `.logo`): belah ketupat volt + "Rusydani" + "Diamond" hijau. */
export function Logo({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <Link
      href={localePath(locale)}
      aria-label={t("header.home")}
      className="flex items-center gap-2.5 text-[18px] font-bold tracking-[-0.01em] whitespace-nowrap"
    >
      <i aria-hidden="true" className="inline-block size-3 rotate-45 bg-volt" />
      <span>
        {t("brand.first")} <b className="font-bold text-volt">{t("brand.second")}</b>
      </span>
    </Link>
  );
}

/**
 * Header storefront — 07 §7, G1: tinggi 64, sticky; latar void → graphite + border bawah
 * saat scroll > 8px (warna saja, aman untuk reduced motion). Search di tengah (disembunyikan
 * ≤600px), bahasa + Masuk di kanan. Hasil pencarian (H10) menyusul.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cx(
        "sticky top-0 z-40 border-b transition-colors duration-[140ms] ease-out",
        scrolled ? "border-steel bg-graphite" : "border-transparent bg-void",
      )}
    >
      <Container className="flex h-16 items-center gap-3 min-[601px]:gap-6">
        <Logo locale={locale} />

        <form
          role="search"
          action={`/${locale}/search`}
          className="hidden h-10 max-w-[460px] flex-1 items-center gap-2.5 border border-steel bg-graphite px-3.5 focus-within:border-bone min-[601px]:flex"
        >
          <Search size={18} strokeWidth={1.5} className="shrink-0 text-fog" aria-hidden="true" />
          <input
            type="search"
            name="q"
            aria-label={t("header.search")}
            placeholder={t("header.searchPlaceholder")}
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ash"
          />
        </form>

        <div className="ml-auto flex items-center gap-2 min-[601px]:gap-4">
          <LanguageSwitcher locale={locale} />
          <Link
            href={localePath(locale, "/login")}
            aria-label={t("header.signIn")}
            className={buttonClasses({
              variant: "secondary",
              size: "sm",
              className: "px-2.5 min-[601px]:px-3.5",
            })}
          >
            <User size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="hidden min-[601px]:inline">{t("header.signIn")}</span>
          </Link>
        </div>
      </Container>
    </header>
  );
}
