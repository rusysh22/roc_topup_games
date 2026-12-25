"use client";

import {
  ChevronRight,
  Gamepad2,
  ListChecks,
  Newspaper,
  ReceiptText,
  Search,
  Store,
  TicketPercent,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

import { Container } from "./container";
import { LanguageMenu } from "./language-switcher";
import { MobileMenu, type NavItem } from "./mobile-menu";
import { ThemeMenu } from "./theme-switcher";
import { UserMenu } from "./user-menu";
import { RESELLER_ENABLED } from "@/lib/features";

type SearchHit = {
  slug: string;
  name: string;
  nameEn: string;
  initials: string;
  coverUrl: string;
  categoryName: { id: string; en: string };
};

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
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [searchedFor, setSearchedFor] = useState("");
  const [open, setOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [focused, setFocused] = useState(false);
  const pathname = usePathname();
  const hints = useMemo(() => t("header.searchHints").split("|"), [t]);
  const typed = useTypedHint(hints, t("header.searchPlaceholder"), focused || query !== "");
  const placeholder =
    typed && typed !== t("header.searchPlaceholder")
      ? t("header.searchTry", { q: typed })
      : t("header.searchPlaceholder");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: SearchHit[] };
        if (ctrl.signal.aborted) return;
        setResults(data.items ?? []);
        setSearchedFor(q);
        setActiveIdx(-1);
        setOpen(true);
      } catch {
        // Abaikan pembatalan ketikan baru.
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open && e.key !== "ArrowDown") return;
    if (e.key === "Escape") {
      setOpen(false);
      setActiveIdx(-1);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActiveIdx((i) => (results.length === 0 ? -1 : (i + 1) % results.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => (results.length === 0 ? -1 : (i - 1 + results.length) % results.length));
    } else if (e.key === "Enter" && activeIdx >= 0 && results[activeIdx]) {
      e.preventDefault();
      const target = results[activeIdx]!;
      setOpen(false);
      setMobileSearch(false);
      router.push(localePath(locale, `topup/${target.slug}`) as never);
    }
  }

  function renderDropdown() {
    const q = query.trim();
    if (!open || !q || searchedFor !== q) return null;
    return (
      <div
        role="region"
        aria-label={t("header.searchResults")}
        data-testid="search-dropdown"
        className="absolute top-full right-0 left-0 z-50 mt-1 border border-steel bg-carbon"
      >
        {results.length === 0 ? (
          <p className="px-3.5 py-3 text-[13px] text-fog">{t("header.searchEmpty", { q })}</p>
        ) : (
          <ul
            role="listbox"
            aria-label={t("header.searchResults")}
            className="divide-y divide-steel"
          >
            {results.map((hit, idx) => {
              const title = locale !== "id" && hit.nameEn ? hit.nameEn : hit.name;
              const cat = hit.categoryName[contentLocale(locale)] || hit.categoryName.id;
              return (
                <li key={hit.slug} role="option" aria-selected={idx === activeIdx}>
                  <Link
                    href={localePath(locale, `topup/${hit.slug}`)}
                    onClick={() => {
                      setOpen(false);
                      setMobileSearch(false);
                    }}
                    className={cx(
                      "flex items-center gap-3 px-3.5 py-2.5 text-[14px] transition-colors duration-[120ms]",
                      idx === activeIdx ? "bg-carbon text-volt" : "hover:bg-carbon",
                    )}
                  >
                    {hit.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- media CMS lokal, ukuran kecil
                      <img src={hit.coverUrl} alt="" className="size-8 shrink-0 object-cover" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="grid size-8 shrink-0 place-items-center bg-graphite text-[11px] font-bold text-fog"
                      >
                        {hit.initials}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{title}</span>
                      <span className="block truncate text-[12px] text-fog">{cat}</span>
                    </span>
                    <ChevronRight size={15} className="shrink-0 text-fog" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Link
          href={localePath(locale, `search?q=${encodeURIComponent(q)}`)}
          onClick={() => {
            setOpen(false);
            setMobileSearch(false);
          }}
          className="flex items-center justify-between border-t border-steel bg-graphite px-3.5 py-2 text-[13px] font-semibold text-volt transition-colors hover:bg-carbon"
        >
          <span className="truncate">{t("header.searchAll", { q })}</span>
          <ChevronRight size={14} className="shrink-0" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <header
      ref={boxRef}
      className={cx(
        "sticky top-0 z-40 border-b transition-colors duration-[140ms] ease-out",
        scrolled ? "border-steel bg-graphite" : "border-transparent bg-void",
      )}
    >
      <Container className="flex h-16 items-center gap-2 min-[601px]:gap-6">
        <MobileMenu locale={locale} items={NAV} logo={<Logo locale={locale} />} />
        <Logo locale={locale} />

        <div className="relative mx-auto hidden max-w-[640px] flex-1 min-[601px]:block">
          <form
            role="search"
            action={`/${locale}/search`}
            onSubmit={() => setOpen(false)}
            className="flex h-10 items-center gap-2.5 border border-steel bg-graphite px-3.5 focus-within:border-bone"
          >
            <Search size={18} strokeWidth={1.5} className="shrink-0 text-fog" aria-hidden="true" />
            <input
              type="search"
              name="q"
              value={query}
              autoComplete="off"
              aria-label={t("header.search")}
              placeholder={placeholder}
              onFocus={() => {
                setFocused(true);
                if (query.trim()) setOpen(true);
              }}
              onBlur={() => setFocused(false)}
              onChange={(e) => {
                const v = e.target.value;
                setQuery(v);
                if (!v.trim()) {
                  setResults([]);
                  setSearchedFor("");
                  setActiveIdx(-1);
                  setOpen(false);
                }
              }}
              onKeyDown={onKeyDown}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ash"
            />
          </form>
          {!mobileSearch ? renderDropdown() : null}
        </div>

        <div className="ml-auto flex items-center gap-1.5 min-[601px]:ml-0 min-[601px]:gap-4">
          <button
            type="button"
            aria-label={t("header.searchToggle")}
            aria-expanded={mobileSearch}
            onClick={() => setMobileSearch((v) => !v)}
            className="grid size-9 place-items-center border border-steel bg-graphite text-fog hover:border-bone hover:text-bone min-[601px]:hidden"
          >
            {mobileSearch ? (
              <X size={16} aria-hidden="true" />
            ) : (
              <Search size={16} aria-hidden="true" />
            )}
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
          {NAV.map((item) => {
            const href = localePath(locale, item.href);
            const active = pathname === href || pathname.startsWith(`${href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex h-full shrink-0 items-center gap-1.5 border-b-2 px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-[140ms]",
                  active ? "border-volt text-bone" : "border-transparent text-fog hover:text-bone",
                )}
              >
                <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
                {t(item.key)}
              </Link>
            );
          })}
        </Container>
      </nav>

      {mobileSearch ? (
        <div className="border-t border-steel bg-void py-2.5 min-[601px]:hidden">
          <Container className="relative">
            <form
              role="search"
              action={`/${locale}/search`}
              onSubmit={() => {
                setOpen(false);
                setMobileSearch(false);
              }}
              className="flex h-10 items-center gap-2.5 border border-steel bg-graphite px-3 focus-within:border-bone"
            >
              <Search
                size={16}
                strokeWidth={1.5}
                className="shrink-0 text-fog"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                value={query}
                autoComplete="off"
                autoFocus
                aria-label={t("header.search")}
                placeholder={t("header.searchPlaceholder")}
                onFocus={() => query.trim() && setOpen(true)}
                onChange={(e) => {
                  const v = e.target.value;
                  setQuery(v);
                  if (!v.trim()) {
                    setResults([]);
                    setSearchedFor("");
                    setActiveIdx(-1);
                    setOpen(false);
                  }
                }}
                onKeyDown={onKeyDown}
                className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ash"
              />
            </form>
            {renderDropdown()}
          </Container>
        </div>
      ) : null}
    </header>
  );
}
