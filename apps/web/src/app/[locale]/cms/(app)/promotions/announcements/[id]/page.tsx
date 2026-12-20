import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { toWibInputValue } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getAnnouncement } from "@/server/cms/promos";
import { db } from "@/server/db";

import { saveAnnouncementAction } from "../actions";
import { AnnouncementForm } from "../announcement-form";

const BASE = "/cms/promotions/announcements";

export default async function AnnouncementDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getAnnouncement(actor, id);
  if (!row) notFound();
  const [history, ids] = await Promise.all([
    recordHistory(actor, "Announcement", id),
    db.announcement.findMany({ select: { id: true }, orderBy: [{ sortOrder: "asc" }] }),
  ]);

  return (
    <AnnouncementForm
      locale={locale}
      values={{
        ...row,
        startsAt: toWibInputValue(row.startsAt),
        endsAt: toWibInputValue(row.endsAt),
      }}
      action={saveAnnouncementAction.bind(null, id, locale)}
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
