import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getNotificationTemplate } from "@/server/cms/notifications";
import { db } from "@/server/db";

import { saveNotificationTemplateAction } from "../actions";
import { NotificationTemplateForm } from "../template-form";
import { TestSendBox } from "../test-send-box";

const BASE = "/cms/content/notifications";

export default async function NotificationTemplateDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getNotificationTemplate(actor, id);
  if (!row) notFound();

  const [history, ids] = await Promise.all([
    recordHistory(actor, "NotificationTemplate", id),
    db.notificationTemplate.findMany({
      select: { id: true },
      orderBy: [{ event: "asc" }, { channel: "asc" }],
    }),
  ]);

  return (
    <NotificationTemplateForm
      locale={locale}
      values={row}
      action={saveNotificationTemplateAction.bind(null, id, locale)}
      backHref={localePath(locale, BASE)}
      pager={neighbors(
        ids.map((r) => r.id),
        id,
        locale,
        BASE,
      )}
      history={
        <>
          <TestSendBox templateId={row.id} channel={row.channel} locale={locale} />
          <RecordHistory locale={locale} rows={history} />
        </>
      }
    />
  );
}
