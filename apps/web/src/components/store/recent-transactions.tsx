import Link from "next/link";

import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { relativeAgo, type RecentTransaction } from "@/lib/recent-transactions";
import { localePath } from "@/lib/routes";

/**
 * Transaksi terbaru (paket 360X) di halaman Cek transaksi (feedback klien: dipindah dari
 * beranda, tampilan disederhanakan). Satu baris per order sukses: nama tersamar · game · item ·
 * waktu. Tanpa ID game, kontak, atau nominal.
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
            <li
              key={`${item.gameSlug}-${index}`}
              className="flex items-center gap-3 px-4 py-2.5 text-[13.5px]"
            >
              <span className="min-w-0 flex-1 truncate">
                <b className="font-semibold">{item.buyer}</b>
                <span className="text-fog"> · </span>
                <Link
                  href={localePath(locale, `/topup/${item.gameSlug}`)}
                  className="hover:text-volt"
                >
                  {item.gameName[lang]}
                </Link>
                <span className="text-fog"> · {item.skuName[lang]}</span>
              </span>
              <span className="shrink-0 text-[12px] text-fog">
                {t(`home.recentAgo.${ago.key}`, { n: ago.n })}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
