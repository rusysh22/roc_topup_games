import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getFaq } from "@/server/cms/content";
import { db } from "@/server/db";

import { saveFaqAction } from "../actions";
import { FaqForm } from "../faq-form";

const BASE = "/cms/content/faqs";

export default async function FaqDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getFaq(actor, id);
  if (!row) notFound();
  const [history, ids] = await Promise.all([
    recordHistory(actor, "Faq", id),
    db.faq.findMany({
      select: { id: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  return (
    <FaqForm
      locale={locale}
      values={row}
      action={saveFaqAction.bind(null, id, locale)}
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
