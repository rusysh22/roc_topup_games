import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Gift, History, Zap } from "lucide-react";

import {
  AuthGamesTicker,
  AuthMobileBanner,
  type ShowcaseGame,
} from "@/components/auth/auth-showcase-live";
import { Container } from "@/components/layout/container";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { getAuthShowcase } from "@/server/catalog/auth-showcase";

/**
 * Bingkai semua halaman `/auth/*`: panel visual kiri (banner CMS + mozaik sampul game) dan
 * kolom form kanan (AuthCard). Panel kiri disembunyikan ≤900px; di HP diganti banner ringkas
 * dengan sampul game bergantian di atas form (R12). Game populer di desktop berjalan (marquee)
 * dengan balon chat ajakan top up yang kalimatnya berganti-ganti.
 */
export default async function AuthLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const { backdropUrl, games } = await getAuthShowcase();

  const perks = [
    { icon: Zap, text: t("auth.showcase.perkFast") },
    { icon: Gift, text: t("auth.showcase.perkPoints") },
    { icon: History, text: t("auth.showcase.perkHistory") },
  ];
  const hooks = [
    t("auth.showcase.hook1"),
    t("auth.showcase.hook2"),
    t("auth.showcase.hook3"),
    t("auth.showcase.hook4"),
    t("auth.showcase.hook5"),
    t("auth.showcase.hook6"),
  ];
  const showcase: ShowcaseGame[] = games.map((g, i) => ({
    slug: g.slug,
    name: locale !== "id" ? g.nameEn : g.name,
    coverUrl: g.coverUrl,
    href: localePath(locale, `/topup/${g.slug}`),
    hook: hooks[i % hooks.length]!,
  }));
  const cta = t("auth.showcase.hookCta");

  return (
    <main>
      <Container className="py-6 min-[601px]:py-12">
        <div className="mx-auto grid max-w-[1040px] border border-steel bg-carbon min-[901px]:grid-cols-[minmax(0,1fr)_440px]">
          <aside className="theme-dark relative hidden overflow-hidden border-r border-steel min-[901px]:block">
            <div
              aria-hidden="true"
              className={
                backdropUrl ? "absolute inset-0 bg-cover bg-center" : "art-banner absolute inset-0"
              }
              style={backdropUrl ? { backgroundImage: `url(${backdropUrl})` } : undefined}
            />
            {backdropUrl ? (
              <div aria-hidden="true" className="absolute inset-0 bg-[var(--overlay)]" />
            ) : null}
            <div aria-hidden="true" className="grid-texture absolute inset-0" />

            <div className="relative flex h-full flex-col justify-between gap-10 p-9">
              <div>
                <Tag tone="peach">{t("auth.showcase.tag")}</Tag>
                <p className="t-display mt-3 max-w-[440px]">
                  {t("auth.showcase.titleBefore")}
                  <em className="text-volt not-italic">{t("auth.showcase.titleAccent")}</em>
                  {t("auth.showcase.titleAfter")}
                </p>
                <ul className="mt-6 grid gap-3">
                  {perks.map(({ icon: Icon, text }) => (
                    <li key={text} className="flex items-start gap-3 text-[14px] text-bone">
                      <span className="chamfer-btn grid size-8 flex-none place-items-center bg-volt-tint text-volt">
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <span className="pt-1.5">{text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {showcase.length > 0 ? (
                <AuthGamesTicker games={showcase} label={t("auth.showcase.gamesLabel")} cta={cta} />
              ) : null}
            </div>
          </aside>

          <div className="min-w-0">
            <AuthMobileBanner
              games={showcase}
              tag={t("auth.showcase.tag")}
              titleBefore={t("auth.showcase.titleBefore")}
              titleAccent={t("auth.showcase.titleAccent")}
              titleAfter={t("auth.showcase.titleAfter")}
              cta={cta}
            />
            {children}
          </div>
        </div>
      </Container>
    </main>
  );
}
