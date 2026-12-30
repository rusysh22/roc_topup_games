import { ArrowRight, Clock, ShieldCheck, UserPlus, Users, Wallet } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { PromoArt, promoNote, PromoStock, promoValue } from "@/components/store/promo-art";
import { buttonClasses } from "@/components/ui/button";
import { Countdown } from "@/components/ui/countdown";
import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { formatDateTimeShortWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import type { HomePromo } from "@/server/promo/home-promos";

/**
 * Kartu kode promo bergaya TIKET (feedback R12, D-065): bagian atas = gambar unggahan admin atau
 * sampul game yang berlaku dengan nilai potongan merah, sobekan tiket bertitik, sisa stok,
 * lalu kode, syarat ber-ikon, dan tombol top up yang langsung membawa kode ke checkout.
 */
export function PromoTicket({ promo: p, locale }: { promo: HomePromo; locale: Locale }) {
  const t = createTranslator(locale);
  const lang = contentLocale(locale);
  const pct = p.type === "PERCENT";
  const single = p.games.length === 1 ? p.games[0] : null;
  const href = (
    single
      ? `${localePath(locale, `topup/${single.slug}`)}?promo=${encodeURIComponent(p.code)}`
      : localePath(locale, "games")
  ) as Route;
  const desc = promoNote(p, locale);

  const terms: { icon: ReactNode; text: string }[] = [];
  if (p.minSubtotal > 0n)
    terms.push({
      icon: <Wallet size={14} />,
      text: t("promoPage.minTx", { amount: formatMoney(p.minSubtotal, locale) }),
    });
  terms.push({
    icon: <Clock size={14} />,
    text: p.endsAt
      ? t("promoPage.until", { date: formatDateTimeShortWib(new Date(p.endsAt), locale) })
      : t("promoPage.unlimited"),
  });
  if (p.quotaPerUser > 0)
    terms.push({
      icon: <Users size={14} />,
      text: t("promoPage.ticketPerUser", { n: formatInteger(p.quotaPerUser, locale) }),
    });
  if (p.newUserOnly)
    terms.push({
      icon: <UserPlus size={14} />,
      text: t("promoPage.ticketNewUser"),
    });

  return (
    <article data-testid={`promo-ticket-${p.code}`} className="ticket group flex h-full">
      <div className="ticket-in relative flex min-w-0 flex-1 flex-col bg-carbon">
        <PromoArt promo={p} className="h-[132px]">
          <div className="flex h-full items-end justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-[12px] leading-4 font-semibold uppercase">
                {t("promoPage.ticketSave")}
              </p>
              <p className="promo-hook num mt-1 w-fit px-2.5 text-[34px] leading-[44px] font-bold tracking-[-0.03em]">
                {promoValue(p, locale)}
              </p>
            </div>
            {pct && p.maxDiscount > 0n ? (
              <span className="shrink-0 border border-gold/60 bg-void/85 px-2 py-0.5 text-[12px] font-semibold text-gold">
                {t("promoPage.ticketUpTo", { amount: formatMoney(p.maxDiscount, locale) })}
              </span>
            ) : null}
          </div>
          {p.showCountdown && p.endsAt ? (
            <div className="absolute top-3 left-4 flex items-center gap-1.5 bg-void/85 px-2 py-1 text-[12px] font-semibold">
              <span className="text-peach">{t("promoPage.ticketEndsIn")}</span>
              <Countdown
                size="sm"
                deadline={{ at: p.endsAt }}
                locale={locale}
                label={t("promoPage.ticketEndsIn")}
              />
            </div>
          ) : null}
        </PromoArt>

        {/* Sobekan tiket. */}
        <div aria-hidden="true" className="ticket-tear" />

        <div className="flex flex-1 flex-col gap-3 p-4 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <span className="text-[11px] font-semibold text-fog uppercase">
                {t("promoPage.ticketCode")}
              </span>
              <span className="border border-dashed border-volt bg-volt-tint px-2.5 py-0.5 font-mono text-[15px] font-bold text-volt">
                {p.code}
              </span>
            </span>
            <span className="inline-flex min-w-0 items-center gap-1 text-[12px] text-fog">
              <ShieldCheck size={13} className="shrink-0 text-volt" aria-hidden="true" />
              <span className="truncate">
                {p.scoped && p.games.length
                  ? single
                    ? single.name[lang]
                    : t("promoPage.ticketGamesMore", { n: formatInteger(p.games.length, locale) })
                  : t("promoPage.ticketAllGames")}
              </span>
            </span>
          </div>
          {desc ? <p className="text-[14px] leading-[21px] font-medium text-bone">{desc}</p> : null}
          <ul className="grid gap-1.5 text-[12.5px] leading-[18px] text-fog">
            {terms.map((term) => (
              <li key={term.text} className="flex items-center gap-2">
                <span aria-hidden="true" className="text-volt">
                  {term.icon}
                </span>
                {term.text}
              </li>
            ))}
          </ul>
          <div className="mt-auto">
            <PromoStock promo={p} locale={locale} />
          </div>
          <Link
            href={href}
            className={buttonClasses({ variant: "primary", size: "sm", className: "w-full" })}
          >
            {t("promoPage.useNow")}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
