import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { toWibInputValue } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getCmsPage } from "@/server/cms/content";
import { db } from "@/server/db";

import { saveCmsPageAction } from "../actions";
import { CmsPageForm } from "../page-form";

const BASE = "/cms/content/pages";

export default async function CmsPageDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsPage(actor, id);
  if (!row) notFound();
  const [history, ids] = await Promise.all([
    recordHistory(actor, "CmsPage", id),
    db.cmsPage.findMany({ select: { id: true }, orderBy: [{ sortOrder: "asc" }, { slug: "asc" }] }),
  ]);

  return (
    <CmsPageForm
      locale={locale}
      values={{
        ...row,
        startsAt: toWibInputValue(row.startsAt),
        endsAt: toWibInputValue(row.endsAt),
      }}
      action={saveCmsPageAction.bind(null, id, locale)}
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
