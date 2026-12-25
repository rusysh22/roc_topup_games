import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Container } from "@/components/layout/container";
import { ButtonLink } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { formatDateWib } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { localizedAlternates } from "@/lib/seo";
import { getPublicArticle } from "@/server/content/articles";
import { contentLocale } from "@/i18n/config";

export const dynamic = "force-dynamic";

const load = cache((slug: string) => getPublicArticle(slug));

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const a = await load(slug);
  if (!a) return {};
  const t = createTranslator(locale);
  const title = `${a.title[contentLocale(locale)]} — ${t("brand.first")} ${t("brand.second")}`;
  const description = a.excerpt[contentLocale(locale)] || t("articles.subtitle");
  return {
    title,
    description,
    alternates: localizedAlternates(locale, `/articles/${slug}`),
    openGraph: {
      title,
      description,
      url: `/${locale}/articles/${slug}`,
      type: "article",
      ...(a.imageUrl && { images: [a.imageUrl] }),
    },
  };
}

export default async function ArticlePage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const a = await load(slug);
  if (!a) notFound();
  const t = createTranslator(locale);
  const paragraphs = a.body[contentLocale(locale)].split(/\n+/).filter((p) => p.trim());

  return (
    <main className="py-10">
      <Container>
        <article className="mx-auto max-w-3xl">
          <Link
            href={localePath(locale, "/articles")}
            className="inline-flex items-center gap-1.5 text-[14px] text-fog hover:text-bone"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {t("articles.back")}
          </Link>
          {a.tag ? (
            <p className="t-micro mt-6 font-semibold tracking-[0.06em] text-volt uppercase">
              {a.tag}
            </p>
          ) : null}
          <h1 className="t-h1 mt-2">{a.title[contentLocale(locale)]}</h1>
          <p className="mt-2 text-[13px] text-fog">
            {t("articles.published", { date: formatDateWib(a.publishedAt, locale) })}
          </p>
          {a.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- media CMS
            <img
              src={a.imageUrl}
              alt=""
              className="mt-6 aspect-[16/9] w-full border border-steel object-cover"
            />
          ) : null}
          {a.excerpt[contentLocale(locale)] ? (
            <p className="mt-6 text-[17px] leading-7 font-medium">
              {a.excerpt[contentLocale(locale)]}
            </p>
          ) : null}
          <div className="mt-4 space-y-4 text-[15px] leading-7">
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          {a.gameSlug && a.gameName ? (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border border-steel bg-carbon p-4">
              <p className="font-semibold">{a.gameName[contentLocale(locale)]}</p>
              <ButtonLink href={localePath(locale, `/topup/${a.gameSlug}`)}>
                {t("articles.topUpCta", { game: a.gameName[contentLocale(locale)] })}
              </ButtonLink>
            </div>
          ) : null}
        </article>
      </Container>
    </main>
  );
}
