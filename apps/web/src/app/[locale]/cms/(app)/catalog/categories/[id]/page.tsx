import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { getCategory } from "@/server/catalog/categories";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/storage";

import { saveCategoryAction } from "../actions";
import { CategoryForm } from "../category-form";

const BASE = "/cms/catalog/categories";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "catalog.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCategory(actor, id);
  if (!row) notFound();
  const [history, ids] = await Promise.all([
    recordHistory(actor, "Category", id),
    db.category.findMany({
      select: { id: true },
      orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
    }),
  ]);

  return (
    <CategoryForm
      locale={locale}
      values={{ ...row, noticeImageUrl: mediaUrl(row.noticeImageKey) }}
      action={saveCategoryAction.bind(null, id, locale)}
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
