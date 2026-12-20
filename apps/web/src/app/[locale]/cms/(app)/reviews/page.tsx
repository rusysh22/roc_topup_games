import { Star } from "lucide-react";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listCmsReviews } from "@/server/reviews/service";

const BASE = "/cms/reviews";

export default async function ReviewsListPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listCmsReviews(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.reviewsList")}
      intro={t("cms.intro.reviewsList")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      exportHref={`/api/cms/export/reviews?locale=${locale}`}
      facets={[
        {
          key: "hidden",
          field: "review.hidden",
          options: codeOptions("reviewHidden", locale),
        },
      ]}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.order.invoice} — ${r.authorMask}`}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      columns={[
        {
          field: "review.orderInvoice",
          cell: (r) => <span className="font-mono text-[13px]">{r.order.invoice}</span>,
        },
        {
          field: "review.game",
          cell: (r) => <span className="font-semibold">{r.game.nameId}</span>,
        },
        {
          field: "review.authorMask",
          cell: (r) => r.authorMask,
        },
        {
          field: "review.rating",
          cell: (r) => (
            <span className="inline-flex items-center gap-1 font-semibold">
              <Star size={14} className="fill-volt text-volt" aria-hidden="true" />
              {r.rating}/5
            </span>
          ),
        },
        {
          field: "review.comment",
          cell: (r) => (
            <span className="line-clamp-1 max-w-[260px] text-fog">{r.comment || "—"}</span>
          ),
        },
        {
          field: "review.hidden",
          cell: (r) => (
            <CodeLabel domain="reviewHidden" code={r.hidden ? "yes" : "no"} locale={locale} />
          ),
        },
      ]}
    />
  );
}
