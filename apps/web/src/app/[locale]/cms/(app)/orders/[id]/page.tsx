import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { getCmsOrder } from "@/server/cms/orders";
import { db } from "@/server/db";

import { OrderDetail } from "./order-detail";

const BASE = "/cms/orders";

function formatAccount(json: unknown): string {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return "";
  return Object.values(json)
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .join(" / ");
}

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "orders.view");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsOrder(actor, id);
  if (!row) notFound();

  const ids = await db.order.findMany({
    select: { id: true },
    orderBy: [{ createdAt: "desc" }],
    take: 200,
  });

  return (
    <OrderDetail
      locale={locale}
      backHref={localePath(locale, BASE)}
      pager={neighbors(
        ids.map((r) => r.id),
        id,
        locale,
        BASE,
      )}
      order={{
        invoice: row.invoice,
        status: row.status,
        phone: row.phone,
        email: row.email,
        subtotal: row.subtotal.toString(),
        fee: row.fee.toString(),
        promoDiscount: row.promoDiscount.toString(),
        total: row.total.toString(),
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        paidAt: row.paidAt?.toISOString() ?? null,
        lines: row.lines.map((l) => ({
          id: l.id,
          gameName: locale === "en" && l.gameNameEn ? l.gameNameEn : l.gameNameId,
          skuName: locale === "en" && l.skuNameEn ? l.skuNameEn : l.skuNameId,
          skuCode: l.sku.code,
          qty: l.qty,
          unitPrice: l.unitPrice.toString(),
          accountSummary: formatAccount(l.accountData),
          nickname: l.nickname,
        })),
        payments: row.payments.map((p) => ({
          id: p.id,
          methodName: locale === "en" && p.method.nameEn ? p.method.nameEn : p.method.nameId,
          methodCode: p.methodCode,
          gateway: p.gateway,
          gatewayRef: p.gatewayRef ?? "",
          amount: p.amount.toString(),
          status: p.status,
          createdAt: p.createdAt.toISOString(),
        })),
        events: row.events.map((ev) => ({
          id: ev.id,
          type: ev.type,
          fromStatus: ev.fromStatus,
          toStatus: ev.toStatus,
          actor: ev.actor,
          createdAt: ev.createdAt.toISOString(),
        })),
      }}
    />
  );
}
