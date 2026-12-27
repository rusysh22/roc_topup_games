"use client";

import {
  ChevronDown,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  ReceiptText,
  Settings,
  User,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { buttonClasses } from "@/components/ui/button";
import { MetaRow } from "@/components/ui/meta";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath, toRoute } from "@/lib/routes";
import { isTier } from "@/server/catalog/pricing";

import { signOutAction } from "@/app/[locale]/(store)/auth/actions";

/** Menu ringkas (feedback klien): hanya tautan yang sering dipakai; sisanya di halaman Akun. */
const MENU_LINKS: ReadonlyArray<{ path: string; label: MessageKey; icon: LucideIcon }> = [
  { path: "/account", label: "auth.menu.account", icon: LayoutDashboard },
  { path: "/account/orders", label: "auth.menu.orders", icon: ReceiptText },
  { path: "/account/balance", label: "auth.menu.topUp", icon: Wallet },
  { path: "/account/settings", label: "auth.menu.settings", icon: Settings },
];

type MenuUser = { name: string; email: string; emailVerified: boolean; tier: string };

/**
 * Tombol akun di header (HOME-01, mockup `.acct` + `.umenu`). Sesi dibaca di klien dari
 * `/api/auth/get-session` agar halaman toko tetap bisa di-cache/SSG (nama pengguna tidak
 * pernah ikut di HTML bersama). Belum masuk → tombol "Masuk" ke `/auth/sign-in?next=…`.
 * Menu: role="menu", Esc menutup & mengembalikan fokus, klik di luar menutup.
 */
export function UserMenu({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const toast = useToast();
  // undefined = sesi belum diketahui (placeholder, tanpa kilasan "Masuk" bagi yang sudah masuk).
  const [user, setUser] = useState<MenuUser | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  /** Staf CMS aktif → tombol "Buka CMS" di menu (feedback klien Maple). */
  const [cmsAccess, setCmsAccess] = useState(false);
  // Path saja (tanpa query): useSearchParams memaksa CSR di halaman SSG (03_MEMORY).
  const here = usePathname();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/get-session", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { user?: MenuUser & { tier?: string } } | null) => {
        if (alive) setUser(data?.user ?? null);
        if (!data?.user) return;
        return fetch("/api/account/cms-access", { cache: "no-store", credentials: "same-origin" })
          .then((r) => (r.ok ? r.json() : null))
          .then((c: { cms?: boolean } | null) => {
            if (alive) setCmsAccess(Boolean(c?.cms));
          });
      })
      .catch(() => {
        if (alive) setUser(null);
      });
    const params = new URLSearchParams(window.location.search);
    if (params.get("signedOut") === "1") {
      toast({ tone: "success", title: t("auth.menu.signedOut") });
      params.delete("signedOut");
      const q = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : ""));
    }
    return () => {
      alive = false;
    };
    // Sekali saat mount; `t`/`toast` stabil per locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    rootRef.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  function onMenuKey(e: KeyboardEvent<HTMLDivElement>) {
    const items = [...(rootRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      setOpen(false);
      buttonRef.current?.focus();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = items.length;
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + n) % n]?.focus();
    }
  }

  if (user === undefined) {
    // Ukuran sama dengan tombol "Masuk" agar header tidak bergeser.
    return (
      <span
        aria-hidden="true"
        className="inline-block h-9 w-11 border border-steel min-[601px]:w-[100px]"
      />
    );
  }

  if (!user) {
    const signIn = localePath(locale, "/auth/sign-in");
    const href =
      here && !here.includes("/auth/") ? `${signIn}?next=${encodeURIComponent(here)}` : signIn;
    return (
      <Link
        href={toRoute(href)}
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
    );
  }

  const initial = user.name.trim().charAt(0).toUpperCase() || "?";
  const tierKey = isTier(user.tier) ? user.tier : "PUBLIC";

  return (
    <div ref={rootRef} className="relative" onKeyDown={onMenuKey}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className={buttonClasses({
          variant: "secondary",
          size: "sm",
          className: "px-2 min-[601px]:px-3",
        })}
      >
        {/* Avatar bulat = pengecualian sah aturan tanpa-pill (07 §2, allow-list guard). */}
        <i
          aria-hidden="true"
          className="avatar grid size-6 place-items-center rounded-full border border-steel bg-graphite text-[12px] font-semibold text-volt not-italic"
        >
          {initial}
        </i>
        {/* Nama aksesibel dari isi (bukan aria-label) dan memuat teks yang terlihat (WCAG 2.5.3).
            `.sr-only` global tidak bisa dibatalkan varian responsif → dua span terpisah. */}
        <span className="sr-only">
          {t("auth.menu.openPrefix")} {user.name}
        </span>
        <span aria-hidden="true" className="hidden max-w-[140px] truncate min-[601px]:inline">
          {user.name}
        </span>
        <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={t("account.nav")}
          className="absolute top-[calc(100%+8px)] right-0 z-[60] w-[260px] max-w-[calc(100vw-24px)] animate-[rise_160ms_var(--ease-out)] border border-steel bg-carbon"
        >
          <div className="flex items-center gap-3 border-b border-steel px-4 py-3">
            <i
              aria-hidden="true"
              className="avatar grid size-9 shrink-0 place-items-center rounded-full border border-steel bg-graphite text-[14px] font-semibold text-volt not-italic"
            >
              {initial}
            </i>
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.name}</p>
              <MetaRow gap="sm" className="text-[12px] text-fog">
                <span>{t(`account.tier.${tierKey}`)}</span>
                {!user.emailVerified ? (
                  <span className="text-peach">{t("auth.menu.unverified")}</span>
                ) : null}
              </MetaRow>
            </div>
          </div>
          <div className="py-1">
            {MENU_LINKS.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                role="menuitem"
                href={localePath(locale, path)}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-3 px-4 text-[14px] font-medium text-fog hover:bg-graphite hover:text-bone focus-visible:bg-graphite focus-visible:text-bone focus-visible:-outline-offset-2"
              >
                <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                {t(label)}
              </Link>
            ))}
          </div>
          {cmsAccess ? (
            <div className="border-t border-steel py-1">
              <Link
                role="menuitem"
                // CMS hanya id/en; /ko/cms diarahkan proxy ke /en/cms.
                href={localePath(locale === "id" ? "id" : "en", "/cms")}
                onClick={() => setOpen(false)}
                data-testid="menu-open-cms"
                className="flex min-h-11 items-center gap-3 px-4 text-[14px] font-semibold text-volt hover:bg-volt-tint focus-visible:bg-volt-tint focus-visible:-outline-offset-2"
              >
                <LayoutGrid size={18} strokeWidth={1.5} aria-hidden="true" />
                {t("auth.menu.openCms")}
              </Link>
            </div>
          ) : null}
          <form action={signOutAction.bind(null, locale)} className="border-t border-steel">
            <button
              type="submit"
              role="menuitem"
              className={cx(
                "flex min-h-11 w-full items-center gap-3 px-4 text-left text-[14px] font-medium text-peach",
                "hover:bg-graphite focus-visible:bg-graphite focus-visible:-outline-offset-2",
              )}
            >
              <LogOut size={18} strokeWidth={1.5} aria-hidden="true" />
              {t("auth.menu.signOut")}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
