import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Gift, History, Zap } from "lucide-react";

import { Container } from "@/components/layout/container";
import { Tag } from "@/components/ui/tag";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { getAuthShowcase } from "@/server/catalog/auth-showcase";

/**
 * Bingkai semua halaman `/auth/*`: panel visual kiri (banner CMS + mozaik sampul game) dan
 * kolom form kanan (AuthCard). Panel kiri disembunyikan ≤900px agar form langsung terlihat.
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

              {games.length > 0 ? (
                <div>
                  <p className="t-micro text-fog">{t("auth.showcase.gamesLabel")}</p>
                  <ul className="mt-2.5 grid grid-cols-6 gap-2">
                    {games.map((g) => (
                      <li key={g.slug}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- media lokal /api/media */}
                        <img
                          src={g.coverUrl}
                          alt={locale !== "id" ? g.nameEn : g.name}
                          loading="lazy"
                          className="chamfer-cover aspect-[3/4] w-full border border-steel object-cover"
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </aside>

          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </main>
  );
}
