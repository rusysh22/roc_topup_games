import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getCmsSupplier } from "@/server/cms/suppliers";
import { db } from "@/server/db";

import { saveSupplierAction } from "../actions";
import { SupplierForm } from "../supplier-form";

const BASE = "/cms/suppliers";

export default async function SupplierDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "suppliers.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsSupplier(actor, id);
  if (!row) notFound();

  const [history, ids] = await Promise.all([
    recordHistory(actor, "Supplier", id),
    db.supplier.findMany({
      select: { id: true },
      orderBy: [{ active: "desc" }, { code: "asc" }],
    }),
  ]);

  return (
    <SupplierForm
      locale={locale}
      values={row}
      action={saveSupplierAction.bind(null, id, locale)}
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
