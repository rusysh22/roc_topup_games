import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getBlacklistEntry } from "@/server/cms/blacklist";
import { db } from "@/server/db";

import { saveBlacklistAction } from "../actions";
import { BlacklistForm } from "../blacklist-form";

const BASE = "/cms/customers/blacklist";

export default async function BlacklistDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "fraud.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getBlacklistEntry(actor, id);
  if (!row) notFound();

  const [history, ids] = await Promise.all([
    recordHistory(actor, "BlacklistEntry", id),
    db.blacklistEntry.findMany({
      select: { id: true },
      orderBy: [{ createdAt: "desc" }],
    }),
  ]);

  return (
    <BlacklistForm
      locale={locale}
      values={row}
      action={saveBlacklistAction.bind(null, id, locale)}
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
