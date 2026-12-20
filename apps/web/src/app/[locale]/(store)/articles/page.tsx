import { Newspaper } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container } from "@/components/layout/container";
import { ArticleCard } from "@/components/store/article-card";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath, toRoute } from "@/lib/routes";
import { localizedAlternates } from "@/lib/seo";
import { listPublicArticles } from "@/server/content/articles";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = createTranslator(locale);
  const title = `${t("articles.title")} — ${t("brand.first")} ${t("brand.second")}`;
  const description = t("articles.subtitle");
  return {
    title,
    description,
    alternates: localizedAlternates(locale, "/articles"),
    openGraph: { title, description, url: `/${locale}/articles` },
  };
}

/** Halaman khusus artikel / berita & event game (feedback beranda klien, Batch 12B). */
export default async function ArticlesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = createTranslator(locale);
  const sp = await searchParams;
  const page = Number(typeof sp.page === "string" ? sp.page : "1") || 1;
  const data = await listPublicArticles(page);
  const pageHref = (p: number) =>
    toRoute(`${localePath(locale, "/articles")}${p > 1 ? `?page=${p}` : ""}`);

  return (
    <main className="py-10">
      <Container>
        <h1 className="t-h1">{t("articles.title")}</h1>
        <p className="mt-2 text-[14px] text-fog">{t("articles.subtitle")}</p>

        {data.items.length === 0 ? (
          <EmptyState
            icon={Newspaper}
            title={t("articles.emptyTitle")}
            description={t("articles.emptyMessage")}
            className="mt-10"
          />
        ) : (
          <ul className="mt-6 grid grid-cols-4 gap-3 max-[960px]:grid-cols-2 max-[480px]:grid-cols-1">
            {data.items.map((a) => (
              <li key={a.slug}>
                <ArticleCard item={a} locale={locale} />
              </li>
            ))}
          </ul>
        )}

        {data.pages > 1 ? (
          <nav
            aria-label={t("articles.pager")}
            className="mt-8 flex items-center justify-center gap-2 text-[14px]"
          >
            {data.page > 1 ? (
              <Link
                href={pageHref(data.page - 1)}
                className="border border-steel px-3 py-2 hover:border-bone"
              >
                {t("articles.prev")}
              </Link>
            ) : null}
            {Array.from({ length: data.pages }, (_, i) => i + 1).map((p) => (
              <Link
                key={p}
                href={pageHref(p)}
                aria-current={p === data.page ? "page" : undefined}
                className={cx(
                  "num grid size-10 place-items-center border",
                  p === data.page
                    ? "border-volt text-volt"
                    : "border-steel text-fog hover:border-bone",
                )}
              >
                {p}
              </Link>
            ))}
            {data.page < data.pages ? (
              <Link
                href={pageHref(data.page + 1)}
                className="border border-steel px-3 py-2 hover:border-bone"
              >
                {t("articles.next")}
              </Link>
            ) : null}
          </nav>
        ) : null}
      </Container>
    </main>
  );
}
