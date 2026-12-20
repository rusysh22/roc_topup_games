import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { actorWith } from "@/server/cms-auth";
import { getCmsCustomer } from "@/server/cms/customers";
import { can } from "@/server/policy";

import { editCustomerAction, requestAdjustAction } from "./actions";
import { CustomerDetail } from "./customer-detail";

export default async function CmsCustomerDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "orders.view");
  if (!actor) return <Forbidden locale={locale} />;

  const row = await getCmsCustomer(actor, id);
  if (!row) notFound();

  const history = await recordHistory(actor, "User", id);

  return (
    <CustomerDetail
      locale={locale}
      backHref={localePath(locale, "/cms/customers")}
      canRequestAdjust={can(actor.role, "wallet.adjust.request")}
      onRequestAdjust={requestAdjustAction.bind(null, id, locale)}
      canEdit={can(actor.role, "customers.manage")}
      onEdit={editCustomerAction.bind(null, id, locale)}
      history={<RecordHistory locale={locale} rows={history} />}
      customer={{
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone,
        tier: row.tier,
        balance: row.balance.toString(),
        pointBalance: row.pointBalance,
        createdAt: row.createdAt.toISOString(),
        walletEntries: row.walletEntries.map((e) => ({
          id: e.id,
          type: e.type,
          amount: e.amount.toString(),
          balanceAfter: e.balanceAfter.toString(),
          note: e.note,
          createdAt: e.createdAt.toISOString(),
        })),
        pointEntries: row.pointEntries.map((p) => ({
          id: p.id,
          type: p.type,
          amount: p.points,
          note: p.note,
          createdAt: p.createdAt.toISOString(),
        })),
        adjustRequests: row.walletAdjustRequests.map((r) => ({
          id: r.id,
          amount: r.amount.toString(),
          reason: r.reason,
          status: r.status,
          requestedByName: r.requestedBy.name,
          reviewedByName: r.reviewedBy?.name ?? "",
          reviewNote: r.reviewNote,
          createdAt: r.createdAt.toISOString(),
        })),
        orders: row.orders.map((o) => ({
          id: o.id,
          invoice: o.invoice,
          status: o.status,
          total: o.total.toString(),
          createdAt: o.createdAt.toISOString(),
        })),
      }}
    />
  );
}
