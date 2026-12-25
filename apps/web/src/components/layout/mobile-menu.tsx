"use client";

import { ChevronRight, Headset, Menu, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

import { LanguageSwitcher } from "./language-switcher";
import { ThemeSwitcher } from "./theme-switcher";

export type NavItem = { href: string; key: MessageKey; icon: LucideIcon };

/**
 * Menu hamburger mobile (≤600px, feedback klien): laci dari kiri dengan latar overlay, daftar
 * menu besar (target sentuh 48px), pemilih bahasa & tema, dan pintasan CS. Tutup lewat tombol,
 * klik overlay, Escape, atau memilih menu. Scroll halaman dikunci selama terbuka; fokus
 * kembali ke tombol hamburger saat ditutup.
 */
export function MobileMenu({
  locale,
  items,
  logo,
}: {
  locale: Locale;
  items: readonly NavItem[];
  logo: React.ReactNode;
}) {
  const t = createTranslator(locale);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      // Jebakan fokus sederhana: Tab tetap di dalam laci.
      if (e.key === "Tab" && panel.current) {
        const nodes = panel.current.querySelectorAll<HTMLElement>("a, button:not([disabled])");
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const triggerEl = trigger.current;
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      triggerEl?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label={t("header.menuOpen")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="grid size-9 shrink-0 place-items-center border border-steel bg-graphite text-bone hover:border-bone min-[601px]:hidden"
      >
        <Menu size={18} aria-hidden="true" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 min-[601px]:hidden">
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="absolute inset-0 animate-[fade-in_var(--dur-base)_var(--ease-out)] bg-[var(--overlay)]"
          />
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="absolute inset-y-0 left-0 flex w-[86%] max-w-[340px] animate-[drawer-in_220ms_var(--ease-out)] flex-col border-r border-steel bg-carbon"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-steel px-4">
              {logo}
              <button
                type="button"
                aria-label={t("header.menuClose")}
                onClick={() => setOpen(false)}
                className="grid size-9 place-items-center border border-steel text-fog hover:border-bone hover:text-bone"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <nav aria-labelledby={titleId} className="flex-1 overflow-y-auto py-2">
              <p id={titleId} className="t-micro px-4 pt-2 pb-1 text-fog">
                {t("header.menuTitle")}
              </p>
              <ul>
                {items.map((item) => {
                  const href = localePath(locale, item.href);
                  const active = pathname === href || pathname.startsWith(`${href}/`);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setOpen(false)}
                        className={cx(
                          "flex min-h-12 items-center gap-3 border-l-2 px-4 text-[15px] font-medium transition-colors duration-[140ms]",
                          active
                            ? "border-volt bg-volt-tint text-bone"
                            : "border-transparent text-bone hover:bg-graphite",
                        )}
                      >
                        <span
                          className={cx(
                            "grid size-8 shrink-0 place-items-center border",
                            active ? "border-volt text-volt" : "border-steel text-fog",
                          )}
                        >
                          <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                        </span>
                        <span className="flex-1">{t(item.key)}</span>
                        <ChevronRight size={16} className="text-fog" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-3 space-y-4 border-t border-steel px-4 pt-4">
                <div>
                  <p className="t-micro mb-2 text-fog">{t("common.language")}</p>
                  <LanguageSwitcher locale={locale} />
                </div>
                <div>
                  <p className="t-micro mb-2 text-fog">{t("common.theme")}</p>
                  <ThemeSwitcher locale={locale} labels />
                </div>
              </div>
            </nav>

            <Link
              href={localePath(locale, "/help")}
              onClick={() => setOpen(false)}
              className="flex shrink-0 items-center gap-3 border-t border-steel px-4 py-3.5 text-[14px] text-fog hover:text-bone"
            >
              <Headset size={18} strokeWidth={1.5} aria-hidden="true" />
              {t("header.menuHelp")}
            </Link>
          </div>
        </div>
      ) : null}
    </>
  );
}
