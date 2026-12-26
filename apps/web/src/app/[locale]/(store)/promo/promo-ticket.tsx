import {
  ArrowRight,
  Clock,
  Coins,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClasses } from "@/components/ui/button";
import { Countdown } from "@/components/ui/countdown";
import { createTranslator } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { formatDateTimeShortWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import type { HomePromo } from "@/server/promo/home-promos";

/**
 * Kartu kode promo bergaya TIKET (feedback R12): bagian atas = kolase sampul game yang
 * berlaku (atau pola ungu bila semua game) dengan nilai potongan besar, sobekan tiket bertitik,
 * lalu kode, syarat ber-ikon, dan tombol top up yang langsung membawa kode ke checkout.
 */
export function PromoTicket({ promo: p, locale }: { promo: HomePromo; locale: Locale }) {
  const t = createTranslator(locale);
  const lang = contentLocale(locale);
  const pct = p.type === "PERCENT";
  const value = pct
    ? `${formatInteger(Math.round(Number(p.value) / 10) / 10, locale)}%`
    : formatMoney(p.value, locale);
  const covers = p.games.filter((g) => g.coverUrl).slice(0, 3);
  const single = p.games.length === 1 ? p.games[0] : null;
  const href = (
    single
      ? `${localePath(locale, `topup/${single.slug}`)}?promo=${encodeURIComponent(p.code)}`
      : localePath(locale, "games")
  ) as Route;
  const desc = p.description[lang];

  const terms: { icon: ReactNode; text: string; tone?: string }[] = [];
  if (p.minSubtotal > 0n)
    terms.push({
      icon: <Wallet size={14} />,
      text: t("promoPage.minTx", { amount: formatMoney(p.minSubtotal, locale) }),
    });
  if (pct && p.maxDiscount > 0n)
    terms.push({
      icon: <Coins size={14} />,
      text: t("promoPage.maxDisc", { amount: formatMoney(p.maxDiscount, locale) }),
      tone: "text-gold",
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
      tone: "text-info",
    });

  return (
    <article
      data-testid={`promo-ticket-${p.code}`}
      className="group relative flex h-full flex-col border border-steel bg-carbon transition-colors duration-[140ms] hover:border-volt"
    >
      {/* Seni tiket: sampul game berlaku / pola ungu, nilai potongan besar. */}
      <div className="promo-ticket-art relative isolate h-[132px] overflow-hidden">
        {covers.length ? (
          <div aria-hidden="true" className="absolute inset-0 -z-10 flex">
            {covers.map((g) => (
              // eslint-disable-next-line @next/next/no-img-element -- media CMS lokal, dekoratif
              <img
                key={g.slug}
                src={g.coverUrl}
                alt=""
                className="h-full min-w-0 flex-1 object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ))}
          </div>
        ) : (
          <div aria-hidden="true" className="promo-ticket-empty absolute inset-0 -z-10" />
        )}
        <div aria-hidden="true" className="promo-ticket-shade absolute inset-0 -z-10" />
        <div aria-hidden="true" className="grid-texture absolute inset-0 -z-10 opacity-40" />
        <div className="flex h-full items-end justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-[12px] leading-4 font-semibold tracking-[0.08em] text-bone/80 uppercase">
              {t("promoPage.ticketSave")}
            </p>
            <p className="num text-[40px] leading-[44px] font-bold tracking-[-0.03em] text-bone drop-shadow-[0_2px_10px_rgb(0_0_0/0.45)]">
              {value}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {pct && p.maxDiscount > 0n ? (
              <span className="border border-gold/60 bg-void/85 px-2 py-0.5 text-[12px] font-semibold text-gold">
                {t("promoPage.ticketUpTo", { amount: formatMoney(p.maxDiscount, locale) })}
              </span>
            ) : null}
            {p.remaining !== null ? (
              <span className="border border-peach/60 bg-void/85 px-2 py-0.5 text-[12px] font-semibold text-peach">
                {t("promoPage.ticketLeft", { n: formatInteger(p.remaining, locale) })}
              </span>
            ) : null}
          </div>
        </div>
        {p.endsAt ? (
          <div className="absolute top-3 left-4 flex items-center gap-1.5 bg-void/85 px-2 py-1 text-[12px] font-semibold">
            <span className="text-peach">{t("promoPage.ticketEndsIn")}</span>
            <Countdown
              deadline={{ at: p.endsAt }}
              locale={locale}
              label={t("promoPage.ticketEndsIn")}
            />
          </div>
        ) : null}
      </div>

      {/* Sobekan tiket. */}
      <div aria-hidden="true" className="ticket-notch" />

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
            <ShieldCheck size={13} className="shrink-0 text-success" aria-hidden="true" />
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
              <span aria-hidden="true" className={term.tone ?? "text-info"}>
                {term.icon}
              </span>
              {term.text}
            </li>
          ))}
        </ul>
        <Link
          href={href}
          className={buttonClasses({ variant: "primary", size: "sm", className: "mt-auto w-full" })}
        >
          <Sparkles size={15} aria-hidden="true" />
          {t("promoPage.useNow")}
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
