import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { toWibInputValue } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { getBanner } from "@/server/catalog/banners";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/storage";

import { saveBannerAction } from "../actions";
import { BannerForm } from "../banner-form";

const BASE = "/cms/promotions/banners";

export default async function BannerPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "promos.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getBanner(actor, id);
  if (!row) notFound();
  const [history, ids] = await Promise.all([
    recordHistory(actor, "Banner", id),
    db.banner.findMany({
      select: { id: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
  ]);
  return (
    <BannerForm
      locale={locale}
      values={{
        ...row,
        startsAt: toWibInputValue(row.startsAt),
        endsAt: toWibInputValue(row.endsAt),
      }}
      imageUrl={mediaUrl(row.imageKey)}
      action={saveBannerAction.bind(null, id, locale)}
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
