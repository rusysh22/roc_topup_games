"use client";

import {
  BadgeCheck,
  Coins,
  Gamepad2,
  LayoutDashboard,
  ReceiptText,
  Settings,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { createTranslator, type MessageKey } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";
import { RESELLER_ENABLED } from "@/lib/features";

/** Rute akun (02 §5). Urutan = urutan menu. */
export const ACCOUNT_LINKS: ReadonlyArray<{ path: string; label: MessageKey; icon: LucideIcon }> = [
  { path: "/account", label: "account.menu.overview", icon: LayoutDashboard },
  { path: "/account/orders", label: "account.menu.orders", icon: ReceiptText },
  { path: "/account/balance", label: "account.menu.balance", icon: Wallet },
  { path: "/account/points", label: "account.menu.points", icon: Coins },
  ...(RESELLER_ENABLED
    ? [{ path: "/account/reseller", label: "account.menu.reseller" as const, icon: BadgeCheck }]
    : []),
  { path: "/account/game-ids", label: "account.menu.gameIds", icon: Gamepad2 },
  { path: "/account/settings", label: "account.menu.settings", icon: Settings },
];

/**
 * Menu akun. Desktop: daftar vertikal, item aktif = latar graphite + garis kiri 2px volt
 * (pola HotProductRow 07 §7). Mobile: baris geser horizontal persegi dengan garis bawah volt
 * (pola SegmentedTabs) — bukan pill. R12: tab aktif digeser ke tengah baris saat dibuka
 * (dulu "Pesanan" terpotong jadi "rders"), tepi baris memudar sebagai tanda bisa digeser.
 */
export function AccountNav({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const pathname = usePathname();
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const ul = list.current;
    const active = ul?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!ul || !active || ul.scrollWidth <= ul.clientWidth) return;
    const target = active.offsetLeft - (ul.clientWidth - active.offsetWidth) / 2;
    ul.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [pathname]);

  return (
    <nav aria-label={t("account.nav")}>
      <ul
        ref={list}
        className="tab-scroll-fade relative flex overflow-x-auto border border-steel [scrollbar-width:none] min-[961px]:flex-col min-[961px]:overflow-visible min-[961px]:border-0"
      >
        {ACCOUNT_LINKS.map(({ path, label, icon: Icon }) => {
          const href = localePath(locale, path);
          const active = pathname === href;
          return (
            <li key={path} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "relative flex h-11 items-center gap-3 px-4 text-[14px] font-medium whitespace-nowrap transition-colors duration-[140ms]",
                  "border-r border-steel min-[961px]:border-r-0 focus-visible:-outline-offset-2",
                  active ? "bg-graphite text-bone" : "text-fog hover:text-bone",
                )}
              >
                <Icon
                  size={18}
                  strokeWidth={1.5}
                  aria-hidden="true"
                  className={cx("max-[960px]:hidden", active && "text-volt")}
                />
                {t(label)}
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-px h-0.5 bg-volt animate-[tab-grow_var(--dur-base)_var(--ease-snap)] min-[961px]:inset-x-auto min-[961px]:inset-y-0 min-[961px]:left-0 min-[961px]:bottom-0 min-[961px]:h-auto min-[961px]:w-0.5"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
