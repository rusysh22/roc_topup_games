import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { cmsUserIds, getCmsUser } from "@/server/cms-users";

import { saveCmsUserAction } from "../actions";
import { CmsUserForm } from "../cms-user-form";

const BASE = "/cms/settings/users";

export default async function CmsUserPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "cms.users.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsUser(actor, id);
  if (!row) notFound();
  const [history, ids] = await Promise.all([
    recordHistory(actor, "CmsUser", id),
    cmsUserIds(actor),
  ]);

  return (
    <CmsUserForm
      locale={locale}
      values={{
        email: row.email,
        name: row.name,
        role: row.role,
        active: row.active,
        linked: row.userId !== null,
        twoFactorEnabled: Boolean(row.user?.twoFactorEnabled),
        isSelf: row.id === actor.id,
      }}
      action={saveCmsUserAction.bind(null, id, locale)}
      backHref={localePath(locale, BASE)}
      pager={neighbors(ids, id, locale, BASE)}
      history={<RecordHistory locale={locale} rows={history} />}
    />
  );
}
