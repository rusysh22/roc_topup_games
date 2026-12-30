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
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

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
 * palet perintah Ctrl K, bahasa, profil) + sidebar menu modul aktif (lipat ke ikon di
 * desktop, drawer di mobile). Modul/item yang tampil sudah difilter izin di server.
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

  const allowed = new Set(allowedItems);
  const modules = CMS_MODULES.map((m) => ({
    ...m,
    items: m.items.filter((i) => allowed.has(i.id)),
  })).filter((m) => m.items.length > 0);
  const current = modules.find((m) => m.id === module?.id);
  const HomeIcon = HOME_ICON;
  const moduleLabel = (id: CmsModuleId) => t(`cms.modules.${id}.label`);

  const sidebar = current ? (
    <nav aria-label={moduleLabel(current.id)} className="flex flex-col gap-0.5 p-2">
      <p className={cx("t-micro px-3 pt-2 pb-2 text-fog", collapsed && "min-[961px]:sr-only")}>
        {moduleLabel(current.id)}
      </p>
      {current.items.map((i) => {
        const active = item?.id === i.id;
        return (
          <Link
            key={i.id}
            href={localePath(locale, i.href)}
            aria-current={active ? "page" : undefined}
            title={collapsed ? t(`cms.items.${i.id}`) : undefined}
            className={cx(
              "flex h-10 items-center gap-3 border-l-2 px-3 text-[14px] font-medium transition-colors duration-[140ms]",
              active
                ? "border-volt bg-graphite text-bone"
                : "border-transparent text-fog hover:bg-graphite hover:text-bone",
            )}
          >
            <span className={cx(collapsed && "min-[961px]:sr-only")}>{t(`cms.items.${i.id}`)}</span>
            {collapsed ? (
              <span aria-hidden="true" className="hidden text-[12px] font-bold min-[961px]:inline">
                {t(`cms.items.${i.id}`).slice(0, 2).toUpperCase()}
              </span>
            ) : null}
            {badges[i.id] ? (
              <span
                data-testid={`cms-badge-${i.id}`}
                className={cx(
                  "num ml-auto min-w-5 bg-peach px-1.5 text-center text-[12px] leading-5 font-bold text-void",
                  collapsed && "min-[961px]:hidden",
                )}
              >
                {badges[i.id]}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  ) : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-steel bg-carbon px-3">
        {current ? (
          <button
            type="button"
            onClick={() => setDrawer(true)}
            aria-label={t("cms.openMenu")}
            className="grid size-10 place-items-center text-fog hover:bg-graphite hover:text-bone min-[961px]:hidden"
          >
            <Menu size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
        ) : null}
        <Link
          href={localePath(locale, "/cms")}
          aria-label={t("cms.openModules")}
          title={t("cms.modulesHome")}
          className="grid size-10 place-items-center text-fog transition-colors hover:bg-graphite hover:text-volt"
        >
          <HomeIcon size={20} strokeWidth={1.5} aria-hidden="true" />
        </Link>
        <nav
          aria-label={t("cms.breadcrumb")}
          className="flex min-w-0 items-center gap-1.5 text-[14px]"
        >
          <Link
            href={localePath(locale, "/cms")}
            className="font-bold whitespace-nowrap hover:text-volt"
          >
            {t("cms.brand")}
          </Link>
          {current ? (
            <>
              <ChevronRight size={14} className="shrink-0 text-ash" aria-hidden="true" />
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
        {sidebar ? (
          <aside
            className={cx(
              "sticky top-14 hidden h-[calc(100dvh-56px)] shrink-0 flex-col border-r border-steel bg-carbon min-[961px]:flex",
              collapsed ? "w-16" : "w-60",
            )}
          >
            <div className="flex-1 overflow-y-auto">{sidebar}</div>
            <button
              type="button"
              onClick={() => writeCollapse(!collapsed)}
              aria-label={collapsed ? t("cms.expand") : t("cms.collapse")}
              aria-expanded={!collapsed}
              className="flex h-11 items-center gap-2 border-t border-steel px-5 text-fog hover:bg-graphite hover:text-bone"
            >
              {collapsed ? (
                <PanelLeftOpen size={18} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={18} strokeWidth={1.5} aria-hidden="true" />
              )}
            </button>
          </aside>
        ) : null}

        {drawer && sidebar ? (
          <div className="fixed inset-0 z-40 min-[961px]:hidden">
            <button
              type="button"
              aria-label={t("common.close")}
              onClick={() => setDrawer(false)}
              className="absolute inset-0 bg-[var(--overlay)] animate-[fade-in_160ms_ease-out]"
            />
            <aside className="relative h-full w-72 max-w-[85vw] border-r border-steel bg-carbon animate-[toast-in_200ms_var(--ease-out)]">
              <div className="flex h-14 items-center justify-between border-b border-steel px-3">
                <span className="font-bold">{t("cms.menu")}</span>
                <button
                  type="button"
                  onClick={() => setDrawer(false)}
                  aria-label={t("common.close")}
                  className="grid size-10 place-items-center text-fog hover:text-bone"
                >
                  <X size={20} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              {sidebar}
            </aside>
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
