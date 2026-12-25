"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";
import { localePath, toRoute } from "@/lib/routes";
import type { PriceListGame } from "@/server/catalog/price-list";
import { contentLocale } from "@/i18n/config";

/** Pemilih game Daftar harga: daftar + pencarian (desktop), select (≤ 960px). */
export function PriceListPicker({
  games,
  active,
  locale,
}: {
  games: readonly PriceListGame[];
  active: string;
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const router = useRouter();
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return games;
    return games.filter((g) => g.name[contentLocale(locale)].toLowerCase().includes(term));
  }, [games, q, locale]);
  const href = (slug: string) => toRoute(`${localePath(locale, "/price-list")}?game=${slug}`);

  return (
    <>
      <label className="block min-[961px]:hidden">
        <span className="t-micro text-fog">{t("priceList.pickGame")}</span>
        <select
          value={active}
          onChange={(e) => router.push(href(e.target.value))}
          className="mt-1.5 h-12 w-full cursor-pointer border border-steel bg-graphite px-3 text-[15px] outline-none focus:border-bone"
        >
          {games.map((g) => (
            <option key={g.slug} value={g.slug}>
              {g.name[contentLocale(locale)]}
            </option>
          ))}
        </select>
      </label>

      <nav
        aria-label={t("priceList.pickGame")}
        className="border border-steel bg-carbon max-[960px]:hidden"
      >
        <div className="flex h-11 items-center gap-2 border-b border-steel px-3 focus-within:bg-graphite">
          <Search size={16} strokeWidth={1.5} className="text-fog" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("priceList.searchGame")}
            aria-label={t("priceList.searchGame")}
            className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-ash"
          />
        </div>
        <ul className="max-h-[560px] overflow-y-auto py-1">
          {shown.map((g) => (
            <li key={g.slug}>
              <Link
                href={href(g.slug)}
                aria-current={g.slug === active ? "page" : undefined}
                className={cx(
                  "flex flex-col border-l-2 px-3 py-2 text-[14px] transition-colors",
                  g.slug === active
                    ? "border-volt bg-graphite font-semibold text-bone"
                    : "border-transparent text-fog hover:bg-graphite hover:text-bone",
                )}
              >
                {g.name[contentLocale(locale)]}
                <span className="text-[12px] font-normal text-ash">{g.category}</span>
              </Link>
            </li>
          ))}
          {shown.length === 0 ? (
            <li className="px-3 py-3 text-[13px] text-fog">{t("priceList.noGame")}</li>
          ) : null}
        </ul>
      </nav>
    </>
  );
}
