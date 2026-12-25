import { Tag as TagIcon, Zap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { buttonClasses } from "@/components/ui/button";
import { Countdown } from "@/components/ui/countdown";
import { EmptyState } from "@/components/ui/empty-state";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { discountPercent, formatDateTimeShortWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { localizedAlternates } from "@/lib/seo";
import { listActiveFlashSales } from "@/server/promo/flash-sale";
import { listPublicPromos } from "@/server/promo/promo";
import { contentLocale } from "@/i18n/config";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = createTranslator(locale);
  const title = `${t("promoPage.title")} — ${t("brand.first")} ${t("brand.second")}`;
  const description = t("promoPage.subtitle");
  return {
    title,
    description,
    alternates: localizedAlternates(locale, "/promo"),
    openGraph: { title, description, url: `/${locale}/promo` },
  };
}

export default async function PromoPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);

  const [flashSales, promos] = await Promise.all([listActiveFlashSales(), listPublicPromos()]);

  return (
    <main className="py-10">
      <Container>
        <h1 className="t-h1">{t("promoPage.title")}</h1>
        <p className="mt-2 text-[14px] text-fog">{t("promoPage.subtitle")}</p>

        <section aria-labelledby="promo-flash-title" className="mt-8">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 id="promo-flash-title" className="t-h2">
              {t("promoPage.flashTitle")}
            </h2>
            {flashSales[0] ? (
              <Countdown
                deadline={{ at: flashSales[0].endsAt.toISOString() }}
                locale={locale}
                label={t("home.flashSale")}
              />
            ) : null}
          </div>

          {flashSales.length === 0 ? (
            <EmptyState
              icon={Zap}
              title={t("promoPage.flashEmpty")}
              description={t("promoPage.subtitle")}
            />
          ) : (
            <ul className="grid grid-cols-4 gap-3 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
              {flashSales.map((item) => {
                const soldPct = Math.round((item.sold / item.quota) * 100);
                const off = discountPercent(item.price, item.compareAt);
                return (
                  <li key={item.id} className="cf">
                    <Link
                      href={localePath(locale, `topup/${item.gameSlug}`)}
                      className="in group block p-4"
                    >
                      <span className="block text-[13px] text-fog">
                        {item.gameName[contentLocale(locale)]}
                      </span>
                      <span className="mt-0.5 block font-semibold transition-colors group-hover:text-volt">
                        {item.skuName[contentLocale(locale)]}
                      </span>
                      <span className="mt-2 flex flex-wrap items-baseline gap-2 text-[18px] font-bold">
                        {formatMoney(item.price, locale)}
                        <span className="text-[13px] font-normal text-fog line-through">
                          {formatMoney(item.compareAt, locale)}
                        </span>
                        {off > 0 ? (
                          <span className="text-[13px] font-semibold text-peach">-{off}%</span>
                        ) : null}
                      </span>
                      <span className="relative mt-3 block h-1 bg-steel" aria-hidden="true">
                        <span
                          className="absolute inset-y-0 left-0 bg-peach"
                          style={{ width: `${soldPct}%` }}
                        />
                      </span>
                      <span className="mt-1.5 block text-[12px] text-fog">
                        {t("home.stock", {
                          left: formatInteger(item.stockLeft, locale),
                          total: formatInteger(item.quota, locale),
                        })}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="promo-codes-title" className="mt-10">
          <h2 id="promo-codes-title" className="t-h2 mb-4">
            {t("promoPage.codesTitle")}
          </h2>

          {promos.length === 0 ? (
            <EmptyState
              icon={TagIcon}
              title={t("promoPage.codesEmpty")}
              description={t("promoPage.subtitle")}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {promos.map((p) => {
                const desc = locale !== "id" && p.descriptionEn ? p.descriptionEn : p.descriptionId;
                const badgeText =
                  p.type === "PERCENT"
                    ? `-${Number(p.value) / 100}%`
                    : `-${formatMoney(p.value, locale)}`;
                return (
                  <article key={p.id} className="cf">
                    <div className="in flex h-full flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="border border-volt bg-graphite px-2.5 py-1 font-mono text-[14px] font-bold text-volt">
                            {p.code}
                          </span>
                          <Tag tone="peach">{badgeText}</Tag>
                        </div>
                        {desc ? <p className="mt-3 text-[14px] text-bone">{desc}</p> : null}
                        <ul className="mt-3 space-y-1 text-[12px] text-fog">
                          {p.minSubtotal > 0n ? (
                            <li>
                              {t("promoPage.minTx", {
                                amount: formatMoney(p.minSubtotal, locale),
                              })}
                            </li>
                          ) : null}
                          {p.type === "PERCENT" && p.maxDiscount > 0n ? (
                            <li>
                              {t("promoPage.maxDisc", {
                                amount: formatMoney(p.maxDiscount, locale),
                              })}
                            </li>
                          ) : null}
                          <li>
                            {p.endsAt
                              ? t("promoPage.until", {
                                  date: formatDateTimeShortWib(p.endsAt, locale),
                                })
                              : t("promoPage.unlimited")}
                          </li>
                        </ul>
                      </div>
                      <Link
                        href={localePath(locale, "games")}
                        className={buttonClasses({
                          variant: "secondary",
                          size: "sm",
                          className: "mt-4 w-full justify-center",
                        })}
                      >
                        {t("promoPage.useNow")}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </Container>
    </main>
  );
}
