import { AlertTriangle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { BackLink, CmsPage, DetailList, PageHeader, Panel } from "@/components/cms/page";
import { RecordHistory } from "@/components/cms/record-history";
import { buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { codeLabel } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { fieldLabel, type FieldKey } from "@/i18n/fields";
import { formatDateTimeWib, formatMoney } from "@/lib/format";
import { maskPhone } from "@/lib/orders/rules";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { actorWith } from "@/server/cms-auth";
import { can } from "@/server/policy";
import { getCmsRefund } from "@/server/refunds/service";
import { mediaUrl } from "@/server/storage";

import {
  approveRefundAction,
  payRefundAction,
  rejectRefundAction,
  reviewRefundAction,
} from "./actions";
import { RefundDecision } from "./refund-decision";

const BASE = "/cms/orders/refunds";

function accountText(json: unknown): string {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return "";
  return Object.values(json)
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .join(" / ");
}

export default async function CmsRefundPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "orders.view");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getCmsRefund(actor, id);
  if (!row) notFound();
  const t = createTranslator(locale);
  const history = await recordHistory(actor, "RefundRequest", id);

  const { order } = row;
  const line = order.lines[0];
  const delivery = line?.fulfillments[0];
  const task = line?.manualTask;
  const amount = formatMoney(row.amount, locale);
  const transfer = row.destination === "TRANSFER";
  const phone = can(actor.role, "orders.viewFullPhone") ? order.phone : maskPhone(order.phone);
  const open = row.status === "REQUESTED" || row.status === "REVIEWING";

  const item = (field: FieldKey, value: ReactNode, mono = false) => ({
    label: fieldLabel(field, locale),
    value: value || "–",
    mono,
  });
  const image = (key: string | null, label: string) =>
    key ? (
      <a href={mediaUrl(key)} target="_blank" rel="noopener noreferrer" className="block w-fit">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={mediaUrl(key)}
          alt={label}
          className="max-h-72 max-w-full border border-steel object-contain"
        />
      </a>
    ) : (
      <p className="text-[14px] text-fog">{t("cms.refund.noEvidence")}</p>
    );

  return (
    <CmsPage width="detail">
      <div className="border-b border-steel pb-4">
        <BackLink href={localePath(locale, BASE)}>{t("cms.form.back")}</BackLink>
        <PageHeader
          mono
          title={order.invoice}
          badge={<CodeLabel domain="refundStatus" code={row.status} locale={locale} />}
          actions={<b className="num text-[22px] leading-9">{amount}</b>}
        />
      </div>

      <div className="grid grid-cols-2 items-start gap-4 max-[1100px]:grid-cols-1">
        <Panel title={t("cms.refund.requestTitle")}>
          <DetailList
            items={[
              item("refund.reason", codeLabel("refundReason", row.reason, locale)),
              item("refund.createdAt", formatDateTimeWib(row.createdAt)),
              item(
                "refund.buyer",
                row.user ? (
                  <Link
                    href={localePath(locale, `/cms/customers/${row.user.id}`)}
                    className="font-medium underline-offset-4 hover:underline"
                  >
                    {row.user.name || row.user.email}
                  </Link>
                ) : (
                  t("cms.refund.guest")
                ),
              ),
              item("order.phone", phone, true),
              item("refund.destination", codeLabel("refundDestination", row.destination, locale)),
              ...(transfer
                ? [
                    item("refund.payoutChannel", row.payoutChannel),
                    item("refund.payoutNumber", row.payoutNumber, true),
                    item("refund.payoutName", row.payoutName),
                  ]
                : []),
              { ...item("refund.note", row.note), wide: true },
            ]}
          />
          <h3 className="mt-5 mb-2 text-[12px] text-fog">
            {fieldLabel("refund.evidence", locale)}
          </h3>
          {image(row.evidenceKey, fieldLabel("refund.evidence", locale))}
        </Panel>

        <div className="space-y-4">
          <Panel
            title={
              <span className="flex flex-wrap items-center gap-3">
                {t("cms.refund.orderTitle")}
                <CodeLabel domain="orderStatus" code={order.status} locale={locale} />
              </span>
            }
            actions={
              <Link
                href={localePath(locale, `/cms/orders/${order.id}`)}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                {t("cms.refund.openOrder")}
              </Link>
            }
          >
            <DetailList
              items={[
                item("order.product", line ? `${line.gameNameId} · ${line.skuNameId}` : ""),
                item(
                  "order.account",
                  [line?.nickname, accountText(line?.accountData)].filter(Boolean).join(" · "),
                ),
                item("refund.paidAt", order.paidAt ? formatDateTimeWib(order.paidAt) : ""),
                item(
                  "refund.completedAt",
                  order.completedAt ? formatDateTimeWib(order.completedAt) : "",
                ),
                item(
                  "refund.supplierStatus",
                  delivery ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <CodeLabel
                        domain="fulfillmentStatus"
                        code={delivery.status}
                        locale={locale}
                      />
                      {delivery.supplier?.name}
                    </span>
                  ) : task ? (
                    <CodeLabel domain="manualStatus" code={task.status} locale={locale} />
                  ) : (
                    ""
                  ),
                ),
                item(
                  "refund.supplierRef",
                  delivery?.serial || delivery?.supplierRef || delivery?.lastError || "",
                  true,
                ),
              ]}
            />
            {task?.proofKey ? (
              <div className="mt-4">
                <h3 className="mb-2 text-[12px] text-fog">{t("cms.refund.deliveryProof")}</h3>
                {image(task.proofKey, t("cms.refund.deliveryProof"))}
              </div>
            ) : null}
          </Panel>

          <Panel title={t("cms.refund.decisionTitle")} className="space-y-4">
            {open && order.status === "SUCCESS" ? (
              <p className="flex gap-2 text-[13px] leading-5 text-warning">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                {t(
                  row.reason === "WRONG_ID" ? "cms.refund.hintWrongId" : "cms.refund.hintDelivered",
                )}
              </p>
            ) : null}
            {row.reviewedAt || row.refundedAt ? (
              <DetailList
                items={[
                  ...(row.reviewedAt
                    ? [
                        item(
                          "refund.reviewedBy",
                          `${row.reviewedBy?.name ?? "–"} · ${formatDateTimeWib(row.reviewedAt)}`,
                        ),
                      ]
                    : []),
                  ...(row.refundedAt
                    ? [
                        item(
                          "refund.refundedAt",
                          [row.paidBy?.name, formatDateTimeWib(row.refundedAt)]
                            .filter(Boolean)
                            .join(" · "),
                        ),
                      ]
                    : []),
                  item("refund.reviewNote", row.reviewNote),
                ]}
              />
            ) : null}
            {row.proofKey ? image(row.proofKey, t("cms.refund.proof")) : null}
            <RefundDecision
              key={row.status}
              locale={locale}
              status={row.status}
              transfer={transfer}
              amount={amount}
              canDecide={can(actor.role, "orders.refundBalance")}
              canPay={can(actor.role, "orders.refundManual")}
              onReview={reviewRefundAction.bind(null, id, locale)}
              onApprove={approveRefundAction.bind(null, id, locale)}
              onReject={rejectRefundAction.bind(null, id, locale)}
              onPay={payRefundAction.bind(null, id, locale)}
            />
          </Panel>
        </div>
      </div>
      <Panel>
        <RecordHistory locale={locale} rows={history} />
      </Panel>
    </CmsPage>
  );
}
