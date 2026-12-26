"use client";

import {
  Gamepad2,
  ListChecks,
  Newspaper,
  ReceiptText,
  Search,
  Store,
  TicketPercent,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, Fragment } from "react";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

import { Container } from "./container";
import { LanguageMenu } from "./language-switcher";
import { SearchPalette } from "./search-palette";
import { MobileMenu, type NavItem } from "./mobile-menu";
import { ThemeMenu } from "./theme-switcher";
import { UserMenu } from "./user-menu";
import { RESELLER_ENABLED } from "@/lib/features";

/** Logo teks (mockup `.logo`): belah ketupat volt + "Maple" + "TopUp" berwarna aksen. */
export function Logo({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <Link
      href={localePath(locale)}
      aria-label={t("header.home")}
      className="flex items-center gap-2.5 text-[18px] font-bold tracking-[-0.01em] whitespace-nowrap max-[420px]:gap-1.5 max-[420px]:text-[15px]"
    >
      <i
        aria-hidden="true"
        className="inline-block size-3 rotate-45 bg-volt max-[420px]:size-2.5"
      />
      <span>
        {t("brand.first")} <b className="font-bold text-volt">{t("brand.second")}</b>
      </span>
    </Link>
  );
}

/** Navbar kedua (feedback beranda klien, Batch 12B): pintasan halaman utama toko. */
const NAV: readonly NavItem[] = [
  { href: "/games", key: "header.navTopup", icon: Gamepad2 },
  { href: "/price-list", key: "header.navPriceList", icon: ListChecks },
  { href: "/track", key: "header.navTrack", icon: ReceiptText },
  { href: "/promo", key: "header.navPromo", icon: TicketPercent },
  { href: "/articles", key: "header.navArticles", icon: Newspaper },
  ...(RESELLER_ENABLED
    ? [{ href: "/account/reseller", key: "header.navReseller", icon: Store } as const]
    : []),
];

/**
 * Placeholder pencarian yang "mengetik" contoh kata kunci bergantian. Diam (teks biasa) bila
 * pengguna memilih reduced motion, sedang fokus, atau sudah mengetik.
 */
function useTypedHint(hints: readonly string[], base: string, paused: boolean): string {
  const [text, setText] = useState(base);
  useEffect(() => {
    if (paused || hints.length === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let hint = 0;
    let len = 0;
    let deleting = false;
    let timer: number;
    const tick = () => {
      const word = hints[hint % hints.length] ?? "";
      if (!deleting) {
        len += 1;
        setText(`${word.slice(0, len)}`);
        if (len >= word.length) {
          deleting = true;
          timer = window.setTimeout(tick, 1600);
          return;
        }
        timer = window.setTimeout(tick, 70);
      } else {
        len -= 1;
        setText(word.slice(0, Math.max(0, len)));
        if (len <= 0) {
          deleting = false;
          hint += 1;
          timer = window.setTimeout(tick, 350);
          return;
        }
        timer = window.setTimeout(tick, 35);
      }
    };
    timer = window.setTimeout(tick, 900);
    return () => {
      window.clearTimeout(timer);
      setText(base);
    };
  }, [hints, base, paused]);
  return paused ? base : text;
}

/**
 * Header storefront — 07 §7, G1 & H10: tinggi 64, sticky; latar void → graphite + border bawah
 * saat scroll > 8px; pencarian instan (debounce 200ms, maks 8 hasil + navigasi panah/Enter)
 * + tombol cari mobile yang membuka bar pencarian.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const hints = useMemo(() => t("header.searchHints").split("|"), [t]);
  const typed = useTypedHint(hints, t("header.searchPlaceholder"), searchOpen);
  const placeholder =
    typed && typed !== t("header.searchPlaceholder")
      ? t("header.searchTry", { q: typed })
      : t("header.searchPlaceholder");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Pintasan keyboard: Ctrl/⌘ + K atau "/" (di luar kolom isian) membuka pencarian.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el?.closest?.("input, textarea, select, [contenteditable=true]");
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header
      className={cx(
        "sticky top-0 z-40 border-b transition-colors duration-[140ms] ease-out",
        scrolled ? "border-steel bg-graphite" : "border-transparent bg-void",
      )}
    >
      <Container className="flex h-16 items-center gap-2 min-[601px]:gap-6">
        <MobileMenu locale={locale} items={NAV} logo={<Logo locale={locale} />} />
        <Logo locale={locale} />

        {/* Feedback R12: kolom cari = pemicu pop up pencarian di tengah layar. */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label={t("header.searchToggle")}
          aria-haspopup="dialog"
          aria-expanded={searchOpen}
          data-testid="search-trigger"
          className="group mx-auto hidden h-10 max-w-[640px] flex-1 items-center gap-2.5 border border-steel bg-graphite px-3.5 text-left transition-colors hover:border-fog min-[601px]:flex"
        >
          <Search
            size={18}
            strokeWidth={1.5}
            className="shrink-0 text-fog transition-colors group-hover:text-volt"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1 truncate text-ash">{placeholder}</span>
          <kbd className="shrink-0 border border-steel px-1.5 font-mono text-[11px] leading-5 text-fog max-[900px]:hidden">
            Ctrl K
          </kbd>
        </button>

        <div className="ml-auto flex items-center gap-1.5 min-[601px]:ml-0 min-[601px]:gap-4">
          <button
            type="button"
            aria-label={t("header.searchToggle")}
            aria-haspopup="dialog"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen(true)}
            className="grid size-9 place-items-center border border-steel bg-graphite text-fog hover:border-bone hover:text-bone min-[601px]:hidden"
          >
            <Search size={16} aria-hidden="true" />
          </button>
          <div className="hidden items-center gap-2 min-[601px]:flex">
            <ThemeMenu locale={locale} />
            <LanguageMenu locale={locale} />
          </div>
          <UserMenu locale={locale} />
        </div>
      </Container>

      <nav aria-label={t("header.nav")} className="border-t border-steel max-[600px]:hidden">
        <Container className="flex h-10 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
          {NAV.map((item, i) => {
            const href = localePath(locale, item.href);
            const active = pathname === href || pathname.startsWith(`${href}/`);
            const Icon = item.icon;
            return (
              <Fragment key={item.href}>
                {/* Garis pembatas tipis antar menu (feedback R9). */}
                {i > 0 ? <span aria-hidden="true" className="h-4 w-px shrink-0 bg-steel" /> : null}
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "flex h-full shrink-0 items-center gap-1.5 border-b-2 px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-[140ms]",
                    active
                      ? "border-volt text-bone"
                      : "border-transparent text-fog hover:text-bone",
                  )}
                >
                  <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
                  {t(item.key)}
                </Link>
              </Fragment>
            );
          })}
        </Container>
      </nav>

      <SearchPalette locale={locale} open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
