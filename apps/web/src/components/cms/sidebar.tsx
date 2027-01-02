"use client";

import { ChevronDown, ChevronsDownUp, ChevronsUpDown, Search, X } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import {
  CMS_MODULES,
  type CmsItemId,
  type CmsModule,
  type CmsModuleId,
} from "@/components/layout/modules";
import { filterNav } from "@/components/layout/nav-filter";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

/** Grup yang disembunyikan (per perangkat). Kosong = semua menu tampil (bawaan). */
const CLOSED_KEY = "rd_cms_nav_closed";
const CLOSED_EVENT = "rd-cms-nav";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(CLOSED_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CLOSED_EVENT, cb);
  };
}
const readClosed = () => window.localStorage.getItem(CLOSED_KEY) ?? "";
function writeClosed(ids: readonly string[]) {
  window.localStorage.setItem(CLOSED_KEY, ids.join(","));
  window.dispatchEvent(new Event(CLOSED_EVENT));
}

const ICONS = Object.fromEntries(CMS_MODULES.map((m) => [m.id, m.icon])) as Record<
  CmsModuleId,
  CmsModule["icon"]
>;

type Badges = Partial<Record<CmsItemId, number>>;

function CountBadge({ id, count }: { id: CmsItemId; count: number | undefined }) {
  if (!count) return null;
  return (
    <span
      data-testid={`cms-badge-${id}`}
      className="num ml-auto min-w-5 bg-peach px-1.5 text-center text-[12px] leading-5 font-bold text-void"
    >
      {count}
    </span>
  );
}

/**
 * Sidebar CMS (D-072): SEMUA modul dan menunya tampil, bisa disembunyikan per grup atau
 * sekaligus, dengan kotak cari di atas. Modul yang dikirim sudah difilter izin di server.
 * Modul berisi satu menu langsung menjadi tautan. Dipakai di desktop dan di laci HP.
 */
export function CmsNav({
  locale,
  modules,
  activeItem,
  badges,
}: {
  locale: Locale;
  modules: readonly CmsModule[];
  activeItem?: CmsItemId;
  badges: Badges;
}) {
  const t = createTranslator(locale);
  const router = useRouter();
  const uid = useId();
  const [query, setQuery] = useState("");
  const closedRaw = useSyncExternalStore(subscribe, readClosed, () => "");
  const closed = new Set(closedRaw.split(",").filter(Boolean));
  const scroller = useRef<HTMLDivElement>(null);

  // Menu aktif selalu terlihat di daftar yang panjang, tanpa menggeser halamannya.
  useEffect(() => {
    const box = scroller.current;
    const el = box?.querySelector<HTMLElement>("[aria-current='page']");
    if (!box || !el) return;
    const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top > box.clientHeight - 48) box.scrollTop += top - box.clientHeight / 2;
  }, [activeItem]);

  const groups = modules.map((m) => ({
    id: m.id,
    label: t(`cms.modules.${m.id}.label`),
    items: m.items.map((i) => ({ ...i, label: t(`cms.items.${i.id}`) })),
  }));
  const searching = query.trim() !== "";
  const shown = filterNav(groups, query);
  const collapsible = groups.filter((g) => g.items.length > 1).map((g) => g.id);
  const allClosed = collapsible.every((id) => closed.has(id));

  const linkCls = (active: boolean) =>
    cx(
      "flex min-h-10 items-center gap-3 border-l-2 py-1.5 pr-3 text-[14px] leading-5 transition-colors duration-[140ms]",
      active
        ? "border-volt bg-graphite font-semibold text-bone"
        : "border-transparent text-fog hover:bg-graphite hover:text-bone",
    );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-1 border-b border-steel p-2">
        <div className="flex h-10 min-w-0 flex-1 items-center border border-steel bg-graphite pl-2.5 focus-within:border-bone">
          <Search size={15} strokeWidth={1.5} className="shrink-0 text-fog" aria-hidden="true" />
          <input
            type="search"
            value={query}
            data-cms-nav-search=""
            aria-label={t("cms.nav.search")}
            placeholder={t("cms.nav.searchPlaceholder")}
            autoComplete="off"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.stopPropagation();
                setQuery("");
              }
              const first = shown[0]?.items[0];
              if (e.key === "Enter" && searching && first) {
                e.preventDefault();
                setQuery("");
                router.push(localePath(locale, first.href) as Route);
              }
            }}
            className="h-full min-w-0 flex-1 bg-transparent px-2 text-[14px] text-bone outline-none placeholder:text-ash [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              aria-label={t("cms.nav.clear")}
              onClick={() => setQuery("")}
              className="grid size-9 shrink-0 place-items-center text-fog hover:text-bone"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <button
          type="button"
          disabled={searching}
          aria-label={allClosed ? t("cms.nav.showAll") : t("cms.nav.hideAll")}
          title={allClosed ? t("cms.nav.showAll") : t("cms.nav.hideAll")}
          onClick={() => writeClosed(allClosed ? [] : collapsible)}
          className="grid size-10 shrink-0 place-items-center text-fog hover:bg-graphite hover:text-bone disabled:text-ash"
        >
          {allClosed ? (
            <ChevronsUpDown size={16} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <ChevronsDownUp size={16} strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>
      </div>

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <nav aria-label={t("cms.menu")} className="py-2">
          {shown.length === 0 ? (
            <p role="status" className="px-4 py-3 text-[13px] text-fog">
              {t("cms.nav.empty")}
            </p>
          ) : null}
          {shown.map((g) => {
            const Icon = ICONS[g.id as CmsModuleId];
            const single = modules.find((m) => m.id === g.id)!.items.length === 1;
            const first = g.items[0]!;
            if (single) {
              const active = first.id === activeItem;
              return (
                <Link
                  key={g.id}
                  href={localePath(locale, first.href)}
                  aria-current={active ? "page" : undefined}
                  className={cx(linkCls(active), "pl-3 font-semibold")}
                >
                  <Icon size={17} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
                  <span className="min-w-0">{first.label}</span>
                  <CountBadge id={first.id} count={badges[first.id]} />
                </Link>
              );
            }
            const open = searching || !closed.has(g.id);
            const hasActive = g.items.some((i) => i.id === activeItem);
            const waiting = g.items.reduce((n, i) => n + (badges[i.id] ?? 0), 0);
            return (
              <div key={g.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`${uid}-${g.id}`}
                  disabled={searching}
                  onClick={() =>
                    writeClosed(open ? [...closed, g.id] : [...closed].filter((id) => id !== g.id))
                  }
                  className={cx(
                    "flex min-h-10 w-full items-center gap-3 border-l-2 border-transparent py-1.5 pr-3 pl-3 text-left text-[14px] font-semibold transition-colors duration-[140ms] enabled:hover:bg-graphite",
                    hasActive ? "text-bone" : "text-fog enabled:hover:text-bone",
                    hasActive && !open && "border-volt bg-graphite",
                  )}
                >
                  <Icon size={17} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{g.label}</span>
                  {!open && waiting > 0 ? (
                    <span className="num min-w-5 bg-peach px-1.5 text-center text-[12px] leading-5 font-bold text-void">
                      {waiting}
                    </span>
                  ) : null}
                  <ChevronDown
                    size={15}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className={cx(
                      "shrink-0 transition-transform duration-[140ms]",
                      !open && "-rotate-90",
                    )}
                  />
                </button>
                <ul id={`${uid}-${g.id}`} hidden={!open} className="mb-1">
                  {g.items.map((i) => {
                    const active = i.id === activeItem;
                    return (
                      <li key={i.id}>
                        <Link
                          href={localePath(locale, i.href)}
                          aria-current={active ? "page" : undefined}
                          className={cx(linkCls(active), "pl-[41px]")}
                        >
                          <span className="min-w-0">{i.label}</span>
                          <CountBadge id={i.id} count={badges[i.id]} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

/** Sidebar versi ringkas: satu ikon per modul, menuju menu pertama yang diizinkan. */
export function CmsRail({
  locale,
  modules,
  activeItem,
  badges,
  onSearch,
}: {
  locale: Locale;
  modules: readonly CmsModule[];
  activeItem?: CmsItemId;
  badges: Badges;
  onSearch: () => void;
}) {
  const t = createTranslator(locale);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-steel p-2">
        <button
          type="button"
          onClick={onSearch}
          aria-label={t("cms.nav.search")}
          title={t("cms.nav.search")}
          className="grid h-10 w-full place-items-center text-fog hover:bg-graphite hover:text-bone"
        >
          <Search size={17} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
      <nav aria-label={t("cms.menu")} className="min-h-0 flex-1 overflow-y-auto py-2">
        {modules.map((m) => {
          const Icon = ICONS[m.id];
          const active = m.items.some((i) => i.id === activeItem);
          const waiting = m.items.reduce((n, i) => n + (badges[i.id] ?? 0), 0);
          const label = t(`cms.modules.${m.id}.label`);
          return (
            <Link
              key={m.id}
              href={localePath(locale, m.items[0]!.href)}
              aria-label={waiting ? `${label} (${waiting})` : label}
              title={label}
              className={cx(
                "relative grid h-11 place-items-center border-l-2 transition-colors duration-[140ms]",
                active
                  ? "border-volt bg-graphite text-bone"
                  : "border-transparent text-fog hover:bg-graphite hover:text-bone",
              )}
            >
              <Icon size={19} strokeWidth={1.5} aria-hidden="true" />
              {waiting > 0 ? (
                <span aria-hidden="true" className="absolute top-2 right-3 size-2 bg-peach" />
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
