import { AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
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

  const item = (field: FieldKey, value: ReactNode) => (
    <div>
      <dt className="text-[12px] text-fog">{fieldLabel(field, locale)}</dt>
      <dd className="mt-0.5 break-words">{value || "–"}</dd>
    </div>
  );
  const grid = "grid grid-cols-2 gap-4 text-[14px] max-[600px]:grid-cols-1";
  const card = "border border-steel bg-carbon p-5";
  const image = (key: string | null, label: string) =>
    key ? (
      <a href={mediaUrl(key)} target="_blank" rel="noopener noreferrer" className="block w-fit">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={mediaUrl(key)}
          alt={label}
          className="max-h-72 border border-steel object-contain"
        />
      </a>
    ) : (
      <p className="text-[14px] text-fog">{t("cms.refund.noEvidence")}</p>
    );

  return (
    <div className="px-6 py-5 max-[600px]:px-3">
      <div className="flex flex-wrap items-center gap-3 border-b border-steel pb-4">
        <Link
          href={localePath(locale, BASE)}
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          {t("cms.form.back")}
        </Link>
        <h1 className="font-mono text-[20px] font-semibold">{order.invoice}</h1>
        <CodeLabel domain="refundStatus" code={row.status} locale={locale} />
        <b className="num ml-auto text-[20px]">{amount}</b>
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-5 max-[960px]:grid-cols-1">
        <div className="space-y-5">
          <section className={card}>
            <h2 className="t-h3 mb-4">{t("cms.refund.requestTitle")}</h2>
            <dl className={grid}>
              {item("refund.reason", codeLabel("refundReason", row.reason, locale))}
              {item("refund.createdAt", formatDateTimeWib(row.createdAt))}
              {item("refund.note", row.note)}
              {item(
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
              )}
              {item("order.phone", <span className="font-mono">{phone}</span>)}
              {item("refund.destination", codeLabel("refundDestination", row.destination, locale))}
              {transfer ? (
                <>
                  {item("refund.payoutChannel", row.payoutChannel)}
                  {item(
                    "refund.payoutNumber",
                    <span className="font-mono">{row.payoutNumber}</span>,
                  )}
                  {item("refund.payoutName", row.payoutName)}
                </>
              ) : null}
            </dl>
            <h3 className="mt-5 mb-2 text-[12px] text-fog">
              {fieldLabel("refund.evidence", locale)}
            </h3>
            {image(row.evidenceKey, fieldLabel("refund.evidence", locale))}
          </section>
        </div>

        <div className="space-y-5">
          <section className={card}>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <h2 className="t-h3">{t("cms.refund.orderTitle")}</h2>
              <CodeLabel domain="orderStatus" code={order.status} locale={locale} />
              <Link
                href={localePath(locale, `/cms/orders/${order.id}`)}
                className={buttonClasses({
                  variant: "secondary",
                  size: "sm",
                  className: "ml-auto",
                })}
              >
                {t("cms.refund.openOrder")}
              </Link>
            </div>
            <dl className={grid}>
              {item("order.product", line ? `${line.gameNameId} · ${line.skuNameId}` : "")}
              {item(
                "order.account",
                [line?.nickname, accountText(line?.accountData)].filter(Boolean).join(" · "),
              )}
              {item("refund.paidAt", order.paidAt ? formatDateTimeWib(order.paidAt) : "")}
              {item(
                "refund.completedAt",
                order.completedAt ? formatDateTimeWib(order.completedAt) : "",
              )}
              {item(
                "refund.supplierStatus",
                delivery ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <CodeLabel domain="fulfillmentStatus" code={delivery.status} locale={locale} />
                    {delivery.supplier?.name}
                  </span>
                ) : task ? (
                  <CodeLabel domain="manualStatus" code={task.status} locale={locale} />
                ) : (
                  ""
                ),
              )}
              {item(
                "refund.supplierRef",
                <span className="font-mono text-[13px]">
                  {delivery?.serial || delivery?.supplierRef || delivery?.lastError || ""}
                </span>,
              )}
            </dl>
            {task?.proofKey ? (
              <div className="mt-4">
                <h3 className="mb-2 text-[12px] text-fog">{t("cms.refund.deliveryProof")}</h3>
                {image(task.proofKey, t("cms.refund.deliveryProof"))}
              </div>
            ) : null}
          </section>

          <section className={`${card} space-y-4`}>
            <h2 className="t-h3">{t("cms.refund.decisionTitle")}</h2>
            {open && order.status === "SUCCESS" ? (
              <p className="flex gap-2 text-[13px] leading-5 text-warning">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                {t(
                  row.reason === "WRONG_ID" ? "cms.refund.hintWrongId" : "cms.refund.hintDelivered",
                )}
              </p>
            ) : null}
            {row.reviewedAt || row.refundedAt ? (
              <dl className={grid}>
                {row.reviewedAt
                  ? item(
                      "refund.reviewedBy",
                      `${row.reviewedBy?.name ?? "–"} · ${formatDateTimeWib(row.reviewedAt)}`,
                    )
                  : null}
                {row.refundedAt
                  ? item(
                      "refund.refundedAt",
                      [row.paidBy?.name, formatDateTimeWib(row.refundedAt)]
                        .filter(Boolean)
                        .join(" · "),
                    )
                  : null}
                {item("refund.reviewNote", row.reviewNote)}
              </dl>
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
          </section>
        </div>
      </div>
      <RecordHistory locale={locale} rows={history} />
    </div>
  );
}
