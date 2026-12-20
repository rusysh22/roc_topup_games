import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StaticPageView } from "@/components/store/static-page-view";
import { isLocale } from "@/i18n/config";
import { getPublicPage } from "@/server/content/service";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const page = await getPublicPage(slug);
  if (!page) return {};
  const title = locale === "en" && page.titleEn ? page.titleEn : page.titleId;
  const description =
    locale === "en" && page.metaDescEn ? page.metaDescEn : page.metaDescId || undefined;
  return { title, description };
}

export default async function CmsStaticPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  return <StaticPageView slug={slug} locale={locale} />;
}
