import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";
import { getCmsReview } from "@/server/reviews/service";

import { saveReviewModerationAction } from "../actions";
import { ReviewForm } from "../review-form";

const BASE = "/cms/reviews";

export default async function ReviewDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsReview(actor, id);
  if (!row) notFound();

  const [history, ids] = await Promise.all([
    recordHistory(actor, "Review", id),
    db.review.findMany({
      select: { id: true },
      orderBy: [{ createdAt: "desc" }],
    }),
  ]);

  return (
    <ReviewForm
      locale={locale}
      values={row}
      action={saveReviewModerationAction.bind(null, id, locale)}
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
