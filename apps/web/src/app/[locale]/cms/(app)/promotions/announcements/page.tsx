import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib, formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listAnnouncements } from "@/server/cms/promos";

const BASE = "/cms/promotions/announcements";

export default async function AnnouncementsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listAnnouncements(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.announcements")}
      intro={t("cms.intro.announcements")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      exportHref={`/api/cms/export/announcements?locale=${locale}`}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.textId}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      columns={[
        { field: "announcement.text", cell: (r) => r.textId },
        {
          field: "announcement.tone",
          cell: (r) => <CodeLabel domain="announcementTone" code={r.tone} locale={locale} />,
        },
        {
          field: "announcement.endsAt",
          cell: (r) => (r.endsAt ? formatDateTimeWib(r.endsAt) : "—"),
        },
        {
          field: "announcement.sortOrder",
          align: "right",
          cell: (r) => formatInteger(r.sortOrder, locale),
        },
        {
          field: "announcement.active",
          cell: (r) => <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />,
        },
      ]}
    />
  );
}
