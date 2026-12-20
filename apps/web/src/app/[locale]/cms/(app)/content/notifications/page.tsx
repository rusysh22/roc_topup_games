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
import { listNotificationTemplates } from "@/server/cms/notifications";

const BASE = "/cms/content/notifications";

export default async function NotificationTemplatesListPage({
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
  const result = await listNotificationTemplates(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.contentNotifications")}
      intro={t("cms.intro.contentNotifications")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      facets={[
        {
          key: "channel",
          field: "notificationTemplate.channel",
          options: codeOptions("notificationChannel", locale),
        },
      ]}
      rowKey={(r) => r.id}
      rowLabel={(r) => (locale === "en" && r.nameEn ? r.nameEn : r.nameId)}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      columns={[
        {
          field: "notificationTemplate.event",
          cell: (r) => <CodeLabel domain="notificationEvent" code={r.event} locale={locale} />,
        },
        {
          field: "notificationTemplate.channel",
          cell: (r) => <CodeLabel domain="notificationChannel" code={r.channel} locale={locale} />,
        },
        {
          field: "notificationTemplate.name",
          cell: (r) => (
            <span className="font-semibold">
              {locale === "en" && r.nameEn ? r.nameEn : r.nameId}
            </span>
          ),
        },
        {
          field: "notificationTemplate.active",
          cell: (r) => <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />,
        },
      ]}
    />
  );
}
