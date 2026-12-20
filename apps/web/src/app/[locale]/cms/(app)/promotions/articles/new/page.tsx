import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveArticleAction } from "../actions";
import { ArticleForm } from "../article-form";
import { articleGameOptions } from "../options";

export default async function NewArticlePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await actorWith(locale, "promos.manage"))) return <Forbidden locale={locale} />;
  return (
    <ArticleForm
      locale={locale}
      values={null}
      games={await articleGameOptions()}
      action={saveArticleAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/promotions/articles")}
    />
  );
}
