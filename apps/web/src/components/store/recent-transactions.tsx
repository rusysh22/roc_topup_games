import { Clock, UserRound } from "lucide-react";
import Link from "next/link";

import { MetaItem, PriceChip } from "@/components/ui/meta";

import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { relativeAgo, type RecentTransaction } from "@/lib/recent-transactions";
import { localePath } from "@/lib/routes";

/**
 * Transaksi terbaru (paket 360X) di halaman Cek transaksi (feedback klien: dipindah dari
 * beranda, tampilan disederhanakan). Satu baris per order sukses: nama tersamar & game di kiri,
 * item & waktu di kanan. Tanpa ID game, kontak, atau nominal.
 */
export function RecentTransactions({
  items,
  locale,
}: {
  items: readonly RecentTransaction[];
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const lang = contentLocale(locale);
  return (
    <section aria-labelledby="recent-title" className="border border-steel bg-carbon">
      <h2
        id="recent-title"
        className="flex items-center gap-2 border-b border-steel px-4 py-3 text-[15px] font-semibold"
      >
        <span
          aria-hidden="true"
          className="size-2 animate-[pulse_2s_ease-in-out_infinite] bg-volt"
        />
        {t("home.recentTitle")}
      </h2>
      <ul className="divide-y divide-steel">
        {items.map((item, index) => {
          const ago = relativeAgo(item.minutesAgo);
          return (
            // Feedback R11: dua kolom ringkas — kiri pembeli + game (bertumpuk), kanan nominal +
            // waktu (bertumpuk, rata kanan). Tinggi baris seragam di HP maupun desktop.
            <li
              key={`${item.gameSlug}-${index}`}
              className="flex items-center gap-3 px-4 py-2.5 max-[600px]:px-3"
            >
              <span className="min-w-0 flex-1">
                <MetaItem
                  className="text-[13.5px] leading-5 font-semibold"
                  icon={<UserRound size={13} strokeWidth={2} className="text-fog" />}
                >
                  {item.buyer}
                </MetaItem>
                <Link
                  href={localePath(locale, `/topup/${item.gameSlug}`)}
                  className="block truncate text-[12.5px] leading-[18px] text-fog transition-colors hover:text-volt"
                >
                  {item.gameName[lang]}
                </Link>
              </span>
              <span className="flex max-w-[55%] shrink-0 flex-col items-end gap-1">
                <PriceChip tone="volt" size="xs" className="max-w-full">
                  <span className="truncate">{item.skuName[lang]}</span>
                </PriceChip>
                <span className="inline-flex items-center gap-1 text-[11.5px] leading-4 text-fog">
                  <Clock size={11} strokeWidth={2} aria-hidden="true" />
                  {t(`home.recentAgo.${ago.key}`, { n: ago.n })}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
