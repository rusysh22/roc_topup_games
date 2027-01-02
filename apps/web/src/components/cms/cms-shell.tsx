"use client";

import {
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Store,
  X,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { LanguageMenu } from "@/components/layout/language-switcher";
import { ThemeMenu } from "@/components/layout/theme-switcher";
import {
  activeModule,
  CMS_MODULES,
  HOME_ICON,
  type CmsItemId,
  type CmsModuleId,
} from "@/components/layout/modules";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

import { CommandPalette } from "./command-palette";
import { CmsNav, CmsRail } from "./sidebar";

const COLLAPSE_KEY = "rd_cms_sidebar";

/** Status lipat sidebar disimpan di localStorage (per perangkat). */
function subscribeCollapse(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener("rd-cms-sidebar", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("rd-cms-sidebar", cb);
  };
}
function readCollapse() {
  return window.localStorage.getItem(COLLAPSE_KEY) === "1";
}
function writeCollapse(value: boolean) {
  window.localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  window.dispatchEvent(new Event("rd-cms-sidebar"));
}

/**
 * Shell CMS — 09 §1 (gaya Odoo/roc_tax): navbar (grid → beranda modul, breadcrumb,
 * palet perintah Ctrl K, bahasa, profil) + sidebar berisi semua modul (D-072: cari, tampil/
 * sembunyi per grup, lipat ke ikon di desktop, laci di HP). Menu sudah difilter izin di server.
 */

/** CMS hanya id/en (ko diarahkan ke en oleh proxy). */
const CMS_LOCALES = ["id", "en"] as const;
export function CmsShell({
  locale,
  actorName,
  roleLabel,
  allowedItems,
  badges = {},
  signOut,
  children,
}: {
  locale: Locale;
  actorName: string;
  roleLabel: string;
  allowedItems: readonly CmsItemId[];
  /** Jumlah yang menunggu tindakan per item menu; 0 tidak ditampilkan. */
  badges?: Partial<Record<CmsItemId, number>>;
  signOut: () => Promise<void>;
  children: ReactNode;
}) {
  const t = createTranslator(locale);
  const pathname = usePathname() ?? "";
  const path = pathname.replace(/^\/(id|en)/, "") || "/";
  const { module, item } = activeModule(path);
  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapse, () => false);
  const [drawer, setDrawer] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const menuButton = useRef<HTMLButtonElement>(null);
  function closeDrawer() {
    setDrawer(false);
    menuButton.current?.focus();
  }

  // Tutup drawer saat pindah halaman.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setDrawer(false);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Laci HP: Esc menutup, halaman di belakangnya tidak ikut menggulir.
  useEffect(() => {
    if (!drawer) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setDrawer(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  const allowed = new Set(allowedItems);
  const modules = CMS_MODULES.map((m) => ({
    ...m,
    items: m.items.filter((i) => allowed.has(i.id)),
  })).filter((m) => m.items.length > 0);
  const current = modules.find((m) => m.id === module?.id);
  const HomeIcon = HOME_ICON;
  const moduleLabel = (id: CmsModuleId) => t(`cms.modules.${id}.label`);

  const nav = <CmsNav locale={locale} modules={modules} activeItem={item?.id} badges={badges} />;

  /** Dari mode ikon: buka sidebar lalu langsung ke kotak cari. */
  function expandAndSearch() {
    writeCollapse(false);
    requestAnimationFrame(() =>
      document.querySelector<HTMLInputElement>("aside input[data-cms-nav-search]")?.focus(),
    );
  }

  return (
    <div className="cms-root flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-steel bg-carbon px-3">
        <button
          ref={menuButton}
          type="button"
          onClick={() => setDrawer(true)}
          aria-label={t("cms.openMenu")}
          aria-expanded={drawer}
          className="grid size-10 shrink-0 place-items-center text-fog hover:bg-graphite hover:text-bone min-[961px]:hidden"
        >
          <Menu size={20} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <Link
          href={localePath(locale, "/cms")}
          aria-label={t("cms.openModules")}
          title={t("cms.modulesHome")}
          className="grid size-10 shrink-0 place-items-center text-fog transition-colors hover:bg-graphite hover:text-volt max-[480px]:hidden"
        >
          <HomeIcon size={20} strokeWidth={1.5} aria-hidden="true" />
        </Link>
        <nav
          aria-label={t("cms.breadcrumb")}
          className="flex min-w-0 items-center gap-1.5 text-[14px]"
        >
          <Link
            href={localePath(locale, "/cms")}
            className={cx(
              "font-bold whitespace-nowrap hover:text-volt",
              item && "max-[600px]:hidden",
            )}
          >
            {t("cms.brand")}
          </Link>
          {current ? (
            <>
              <ChevronRight
                size={14}
                className="shrink-0 text-ash max-[600px]:hidden"
                aria-hidden="true"
              />
              <Link
                href={localePath(locale, current.href)}
                className="truncate text-fog hover:text-bone max-[600px]:hidden"
              >
                {moduleLabel(current.id)}
              </Link>
            </>
          ) : null}
          {item ? (
            <>
              <ChevronRight
                size={14}
                className="shrink-0 text-ash max-[600px]:hidden"
                aria-hidden="true"
              />
              <Link
                href={localePath(locale, item.href)}
                aria-current="page"
                className="truncate text-bone"
              >
                {t(`cms.items.${item.id}`)}
              </Link>
            </>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label={`${t("cms.palette.shortcut")} — ${t("cms.palette.title")}`}
            className="flex h-9 items-center gap-2 border border-steel px-3 text-[13px] text-fog transition-colors hover:border-bone hover:text-bone"
          >
            <Search size={16} strokeWidth={1.5} aria-hidden="true" />
            <span className="max-[600px]:hidden">{t("cms.palette.shortcut")}</span>
          </button>
          {/* Tema terang/gelap juga di CMS (feedback klien Maple) — satu tombol + dropdown/hover. */}
          <ThemeMenu locale={locale} />
          <div className="max-[600px]:hidden">
            <LanguageMenu locale={locale} locales={CMS_LOCALES} />
          </div>
          <Link
            href={localePath(locale)}
            title={t("cms.storefront")}
            aria-label={t("cms.storefront")}
            className="grid size-9 place-items-center text-fog hover:bg-graphite hover:text-bone max-[600px]:hidden"
          >
            <Store size={18} strokeWidth={1.5} aria-hidden="true" />
          </Link>
          <div className="flex items-center gap-2 border-l border-steel pl-3">
            <span className="text-right leading-tight max-[600px]:hidden">
              <span className="block text-[13px] font-semibold">{actorName}</span>
              <span className="block text-[12px] text-fog">{roleLabel}</span>
            </span>
            <form action={signOut}>
              <button
                type="submit"
                aria-label={t("cms.signOut")}
                title={t("cms.signOut")}
                className="grid size-9 place-items-center text-fog hover:bg-graphite hover:text-peach"
              >
                <LogOut size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside
          className={cx(
            "sticky top-14 hidden h-[calc(100dvh-56px)] shrink-0 flex-col border-r border-steel bg-carbon min-[961px]:flex",
            collapsed ? "w-16" : "w-64",
          )}
        >
          {collapsed ? (
            <CmsRail
              locale={locale}
              modules={modules}
              activeItem={item?.id}
              badges={badges}
              onSearch={expandAndSearch}
            />
          ) : (
            <div className="min-h-0 flex-1">{nav}</div>
          )}
          <button
            type="button"
            onClick={() => writeCollapse(!collapsed)}
            aria-label={collapsed ? t("cms.expand") : t("cms.collapse")}
            aria-expanded={!collapsed}
            className="flex h-11 shrink-0 items-center gap-3 border-t border-steel px-[22px] text-[13px] text-fog hover:bg-graphite hover:text-bone"
          >
            {collapsed ? (
              <PanelLeftOpen size={18} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose size={18} strokeWidth={1.5} aria-hidden="true" />
                {t("cms.collapse")}
              </>
            )}
          </button>
        </aside>

        {drawer ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("cms.menu")}
            className="fixed inset-0 z-40 min-[961px]:hidden"
          >
            <button
              type="button"
              tabIndex={-1}
              aria-label={t("common.close")}
              onClick={closeDrawer}
              className="absolute inset-0 bg-[var(--overlay)] animate-[fade-in_160ms_ease-out]"
            />
            <div className="relative flex h-full w-80 max-w-[88vw] flex-col border-r border-steel bg-carbon animate-[toast-in_200ms_var(--ease-out)]">
              <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-steel pr-2 pl-4">
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-[14px] font-semibold">{actorName}</span>
                  <span className="block truncate text-[12px] text-fog">{roleLabel}</span>
                </span>
                <button
                  type="button"
                  autoFocus
                  onClick={closeDrawer}
                  aria-label={t("common.close")}
                  className="grid size-10 shrink-0 place-items-center text-fog hover:text-bone"
                >
                  <X size={20} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <div className="min-h-0 flex-1">{nav}</div>
              {/* Tautan yang tidak muat di bar atas HP. */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-steel p-2 min-[601px]:hidden">
                <Link
                  href={localePath(locale)}
                  className="flex h-10 items-center gap-2 px-2 text-[13px] text-fog hover:text-bone"
                >
                  <Store size={17} strokeWidth={1.5} aria-hidden="true" />
                  {t("cms.storefront")}
                </Link>
                <LanguageMenu locale={locale} locales={CMS_LOCALES} />
              </div>
            </div>
          </div>
        ) : null}

        <div className="min-w-0 flex-1">{children}</div>
      </div>

      <CommandPalette
        locale={locale}
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        entries={modules.flatMap((m) =>
          m.items.map((i) => ({
            id: i.id,
            label: t(`cms.items.${i.id}`),
            group: moduleLabel(m.id),
            href: localePath(locale, i.href) as Route,
          })),
        )}
      />
    </div>
  );
}
