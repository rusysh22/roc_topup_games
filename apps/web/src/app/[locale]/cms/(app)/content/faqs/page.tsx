import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listFaqs } from "@/server/cms/content";

const BASE = "/cms/content/faqs";

export default async function FaqsListPage({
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
  const result = await listFaqs(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.contentFaqs")}
      intro={t("cms.intro.contentFaqs")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      exportHref={`/api/cms/export/faqs?locale=${locale}`}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.questionId}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      columns={[
        {
          field: "faq.category",
          cell: (r) => <span className="font-mono text-fog">{r.category}</span>,
        },
        {
          field: "faq.question",
          cell: (r) => <span className="font-semibold">{r.questionId}</span>,
        },
        {
          field: "faq.sortOrder",
          align: "right",
          cell: (r) => formatInteger(r.sortOrder, locale),
        },
        {
          field: "faq.active",
          cell: (r) => <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />,
        },
      ]}
    />
  );
}
