import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { getSkuGroup } from "@/server/catalog/sku-groups";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/storage";

import { saveSkuGroupAction } from "../actions";
import { SkuGroupForm } from "../sku-group-form";

const BASE = "/cms/catalog/sku-groups";

export default async function SkuGroupPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "catalog.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getSkuGroup(actor, id);
  if (!row) notFound();
  const [history, ids, games] = await Promise.all([
    recordHistory(actor, "SkuGroup", id),
    db.skuGroup.findMany({
      select: { id: true },
      orderBy: [{ game: { nameId: "asc" } }, { sortOrder: "asc" }],
    }),
    db.game.findMany({
      select: { id: true, nameId: true, slug: true },
      orderBy: { nameId: "asc" },
    }),
  ]);
  return (
    <SkuGroupForm
      locale={locale}
      values={{
        ...row,
        noticeImageUrl: mediaUrl(row.noticeImageKey),
        iconImageUrl: mediaUrl(row.iconKey),
      }}
      games={games.map((g) => ({ value: g.id, label: g.nameId, hint: g.slug }))}
      action={saveSkuGroupAction.bind(null, id, locale)}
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
