import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getCmsPaymentMethod } from "@/server/cms/payment-methods";
import { db } from "@/server/db";

import { savePaymentMethodAction } from "../actions";
import { PaymentMethodForm } from "../method-form";

const BASE = "/cms/payments/methods";

export default async function PaymentMethodPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "suppliers.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsPaymentMethod(actor, id);
  if (!row) notFound();

  const [history, ids] = await Promise.all([
    recordHistory(actor, "PaymentMethod", id),
    db.paymentMethod.findMany({
      select: { id: true },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
    }),
  ]);

  return (
    <PaymentMethodForm
      locale={locale}
      values={row}
      action={savePaymentMethodAction.bind(null, id, locale)}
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
