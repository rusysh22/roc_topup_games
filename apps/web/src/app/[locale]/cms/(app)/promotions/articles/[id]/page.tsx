import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { toWibInputValue } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getCmsArticle } from "@/server/content/articles";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/storage";

import { saveArticleAction } from "../actions";
import { ArticleForm } from "../article-form";
import { articleGameOptions } from "../options";

const BASE = "/cms/promotions/articles";

export default async function ArticleEditPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsArticle(actor, id);
  if (!row) notFound();
  const [history, ids, games] = await Promise.all([
    recordHistory(actor, "Article", id),
    db.article.findMany({ select: { id: true }, orderBy: [{ publishedAt: "desc" }] }),
    articleGameOptions(),
  ]);
  return (
    <ArticleForm
      locale={locale}
      games={games}
      values={{
        slug: row.slug,
        tag: row.tag,
        titleId: row.titleId,
        titleEn: row.titleEn,
        excerptId: row.excerptId,
        excerptEn: row.excerptEn,
        bodyId: row.bodyId,
        bodyEn: row.bodyEn,
        gameId: row.gameId ?? "",
        status: row.status,
        publishedAt: toWibInputValue(row.publishedAt),
      }}
      imageUrl={mediaUrl(row.imageKey)}
      action={saveArticleAction.bind(null, id, locale)}
      backHref={localePath(locale, BASE)}
      pager={neighbors(
        ids.map((r) => r.id),
        id,
        locale,
        BASE,
      )}
      history={<RecordHistory locale={locale} rows={history} />}
    />
  );
}
