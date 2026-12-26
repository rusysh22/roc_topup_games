"use client";

import {
  ArrowRight,
  ChevronRight,
  CornerDownLeft,
  Flame,
  ListChecks,
  ReceiptText,
  Search,
  Sparkles,
  TicketPercent,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

export type SearchHit = {
  slug: string;
  name: string;
  nameEn: string;
  initials: string;
  coverUrl: string;
  categoryName: { id: string; en: string };
  publisher?: string;
};

const noop = () => () => {};
const ROTATE_MS = 3800;
const PAGE = 4;

/**
 * Pop up pencarian (feedback R12): muncul di TENGAH layar dengan latar buram & animasi masuk
 * perlahan. Kosong → saran dinamis: game "lagi ramai dicari" berganti bertahap tiap ±4 detik
 * (sampul, kategori, publisher, tombol top up), kata kunci contoh, dan pintasan halaman.
 * Mengetik → hasil instan (debounce 200ms, maks 8) dengan navigasi panah / Enter.
 * Esc / klik latar / tombol X menutup; fokus kembali ke pemicu.
 */
export function SearchPalette({
  locale,
  open,
  onClose,
}: {
  locale: Locale;
  open: boolean;
  onClose: () => void;
}) {
  const mounted = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  if (!mounted || !open) return null;
  return createPortal(<Palette locale={locale} onClose={onClose} />, document.body);
}

function Palette({ locale, onClose }: { locale: Locale; onClose: () => void }) {
  const t = createTranslator(locale);
  const lang = contentLocale(locale);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [searchedFor, setSearchedFor] = useState("");
  const [activeIdx, setActiveIdx] = useState(-1);
  const [suggest, setSuggest] = useState<SearchHit[]>([]);
  const [page, setPage] = useState(0);
  const [closing, setClosing] = useState(false);
  const hints = useMemo(() => t("header.searchHints").split("|"), [t]);

  const close = () => {
    setClosing(true);
    window.setTimeout(onClose, 160);
  };

  // Kunci gulir halaman & fokus input saat terbuka.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = window.setTimeout(() => input.current?.focus(), 30);
    return () => {
      document.body.style.overflow = prev;
      window.clearTimeout(id);
    };
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/search?suggest=1", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: SearchHit[] }) => setSuggest(d.items ?? []))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  // Saran berganti bertahap (dinamis) — berhenti bila reduced motion.
  const pages = Math.max(1, Math.ceil(suggest.length / PAGE));
  useEffect(() => {
    if (pages <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setPage((p) => (p + 1) % pages), ROTATE_MS);
    return () => window.clearInterval(id);
  }, [pages]);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: SearchHit[] };
        if (ctrl.signal.aborted) return;
        setResults(data.items ?? []);
        setSearchedFor(q);
        setActiveIdx(-1);
      } catch {
        // Ketikan baru membatalkan permintaan lama.
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  const q = query.trim();
  const showResults = q !== "" && searchedFor === q;
  const list = showResults ? results : [];

  function go(slug: string) {
    close();
    router.push(localePath(locale, `topup/${slug}`) as never);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (!list.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % list.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + list.length) % list.length);
    } else if (e.key === "Enter" && activeIdx >= 0 && list[activeIdx]) {
      e.preventDefault();
      go(list[activeIdx]!.slug);
    }
  }

  const visible = suggest.slice(page * PAGE, page * PAGE + PAGE);
  const title = (h: SearchHit) => (locale !== "id" && h.nameEn ? h.nameEn : h.name);
  const cat = (h: SearchHit) => h.categoryName[lang] || h.categoryName.id;

  return (
    <div
      className={cx(
        "fixed inset-0 z-[80] flex items-start justify-center px-3 pt-[10vh] max-[600px]:pt-3",
        closing ? "search-out" : "search-in",
      )}
      onKeyDown={onKeyDown}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={t("header.searchClose")}
        onClick={close}
        className="search-backdrop absolute inset-0 cursor-default bg-void/60"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("header.search")}
        data-testid="search-palette"
        className="search-panel relative flex max-h-[min(640px,calc(100dvh-24px))] w-full max-w-[640px] flex-col overflow-hidden border border-steel bg-carbon shadow-[0_30px_80px_rgb(0_0_0/0.55)]"
      >
        <form
          role="search"
          action={`/${locale}/search`}
          onSubmit={() => close()}
          className="flex h-14 shrink-0 items-center gap-3 border-b border-steel px-4"
        >
          <Search size={20} strokeWidth={1.75} className="shrink-0 text-volt" aria-hidden="true" />
          <input
            ref={input}
            type="search"
            name="q"
            value={query}
            autoComplete="off"
            aria-label={t("header.search")}
            placeholder={t("header.searchPlaceholder")}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!e.target.value.trim()) {
                setResults([]);
                setSearchedFor("");
                setActiveIdx(-1);
              }
            }}
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none! placeholder:text-ash"
          />
          <button
            type="button"
            onClick={close}
            aria-label={t("header.searchClose")}
            className="grid size-8 shrink-0 place-items-center border border-steel text-fog transition-colors hover:border-bone hover:text-bone"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </form>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {q ? (
            <div role="region" aria-label={t("header.searchResults")} data-testid="search-dropdown">
              {showResults && list.length === 0 ? (
                <p className="px-4 py-6 text-center text-[14px] text-fog">
                  {t("header.searchEmpty", { q })}
                </p>
              ) : (
                <ul role="listbox" aria-label={t("header.searchResults")} className="p-2">
                  {list.map((hit, idx) => (
                    <li key={hit.slug} role="option" aria-selected={idx === activeIdx}>
                      <Link
                        href={localePath(locale, `topup/${hit.slug}`)}
                        onClick={() => close()}
                        onMouseEnter={() => setActiveIdx(idx)}
                        className={cx(
                          "flex items-center gap-3 px-2.5 py-2 transition-colors duration-[120ms]",
                          idx === activeIdx ? "bg-volt-tint text-bone" : "hover:bg-graphite",
                        )}
                      >
                        <Cover hit={hit} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold">
                            {title(hit)}
                          </span>
                          <span className="block truncate text-[12px] text-fog">{cat(hit)}</span>
                        </span>
                        {idx === activeIdx ? (
                          <CornerDownLeft
                            size={15}
                            className="shrink-0 text-volt"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            size={15}
                            className="shrink-0 text-ash"
                            aria-hidden="true"
                          />
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href={localePath(locale, `search?q=${encodeURIComponent(q)}`)}
                onClick={() => close()}
                className="flex items-center justify-between border-t border-steel bg-graphite px-4 py-2.5 text-[13px] font-semibold text-volt transition-colors hover:bg-steel/40"
              >
                <span className="truncate">{t("header.searchAll", { q })}</span>
                <ArrowRight size={15} className="shrink-0" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="space-y-5 p-4">
              {visible.length ? (
                <section aria-labelledby="sp-trending">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h2
                      id="sp-trending"
                      className="flex items-center gap-1.5 text-[12px] font-semibold tracking-[0.06em] text-peach uppercase"
                    >
                      <Flame size={14} strokeWidth={2} aria-hidden="true" />
                      {t("header.searchTrending")}
                    </h2>
                    <span className="flex items-center gap-1" aria-hidden="true">
                      {Array.from({ length: pages }).map((_, i) => (
                        <span
                          key={i}
                          className={cx(
                            "h-1 transition-all duration-300",
                            i === page ? "w-5 bg-volt" : "w-2 bg-steel",
                          )}
                        />
                      ))}
                    </span>
                  </div>
                  <ul key={page} className="grid grid-cols-2 gap-2 max-[480px]:grid-cols-1">
                    {visible.map((hit, i) => (
                      <li
                        key={hit.slug}
                        className="search-card"
                        style={{ animationDelay: `${i * 70}ms` }}
                      >
                        <Link
                          href={localePath(locale, `topup/${hit.slug}`)}
                          onClick={() => close()}
                          className="group flex items-center gap-3 border border-steel bg-graphite/50 p-2 transition-colors hover:border-volt hover:bg-volt-tint"
                        >
                          <Cover hit={hit} size="md" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] leading-5 font-semibold group-hover:text-volt">
                              {title(hit)}
                            </span>
                            <span className="block truncate text-[12px] leading-4 text-fog">
                              {hit.publisher || cat(hit)}
                            </span>
                            <span className="mt-1 inline-flex items-center gap-1 text-[11px] leading-4 font-semibold text-success">
                              <Sparkles size={11} aria-hidden="true" />
                              {t("header.searchTopupCta")}
                            </span>
                          </span>
                          <ChevronRight
                            size={16}
                            className="shrink-0 text-ash transition-transform group-hover:translate-x-0.5 group-hover:text-volt"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : (
                <div className="grid grid-cols-2 gap-2 max-[480px]:grid-cols-1" aria-hidden="true">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-[66px] animate-pulse border border-steel bg-graphite/50"
                    />
                  ))}
                </div>
              )}

              <section aria-labelledby="sp-keywords">
                <h2
                  id="sp-keywords"
                  className="mb-2 text-[12px] font-semibold tracking-[0.06em] text-fog uppercase"
                >
                  {t("header.searchKeywords")}
                </h2>
                <ul className="flex flex-wrap gap-1.5">
                  {hints.map((h) => (
                    <li key={h}>
                      <button
                        type="button"
                        onClick={() => {
                          setQuery(h);
                          input.current?.focus();
                        }}
                        className="inline-flex h-8 items-center gap-1.5 border border-steel px-2.5 text-[13px] text-bone transition-colors hover:border-info hover:text-info"
                      >
                        <Search size={12} className="text-fog" aria-hidden="true" />
                        {h}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="sp-shortcuts">
                <h2
                  id="sp-shortcuts"
                  className="mb-2 text-[12px] font-semibold tracking-[0.06em] text-fog uppercase"
                >
                  {t("header.searchShortcuts")}
                </h2>
                <ul className="grid grid-cols-3 gap-2 max-[480px]:grid-cols-1">
                  {(
                    [
                      {
                        href: "/promo",
                        key: "header.navPromo",
                        icon: TicketPercent,
                        tone: "text-peach",
                      },
                      {
                        href: "/track",
                        key: "header.navTrack",
                        icon: ReceiptText,
                        tone: "text-teal",
                      },
                      {
                        href: "/price-list",
                        key: "header.navPriceList",
                        icon: ListChecks,
                        tone: "text-gold",
                      },
                    ] as const
                  ).map(({ href, key, icon: Icon, tone }) => (
                    <li key={href}>
                      <Link
                        href={localePath(locale, href)}
                        onClick={() => close()}
                        className="flex h-11 items-center gap-2.5 border border-steel px-3 text-[13px] font-semibold transition-colors hover:border-bone"
                      >
                        <Icon size={16} strokeWidth={1.75} className={tone} aria-hidden="true" />
                        <span className="truncate">{t(key)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </div>

        <p className="flex shrink-0 items-center justify-between border-t border-steel px-4 py-2 text-[11.5px] text-ash max-[600px]:hidden">
          <span>{t("header.searchKbdHint")}</span>
          <span>{t("header.searchHotNote")}</span>
        </p>
      </div>
    </div>
  );
}

function Cover({ hit, size }: { hit: SearchHit; size: "sm" | "md" }) {
  const cls = size === "md" ? "size-12" : "size-9";
  return hit.coverUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- media CMS lokal, ukuran kecil
    <img src={hit.coverUrl} alt="" className={cx(cls, "chamfer-btn shrink-0 object-cover")} />
  ) : (
    <span
      aria-hidden="true"
      className={cx(
        cls,
        "grid shrink-0 place-items-center bg-steel text-[12px] font-bold text-fog",
      )}
    >
      {hit.initials}
    </span>
  );
}
