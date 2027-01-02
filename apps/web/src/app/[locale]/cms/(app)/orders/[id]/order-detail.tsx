"use client";

import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useActionState, useState, useTransition, type ReactNode } from "react";

import { Combobox } from "@/components/cms/combobox";
import { CODE_FILL, CodeLabel } from "@/components/cms/code-label";
import { fileCls, inputCls } from "@/components/cms/control";
import { DataTable } from "@/components/cms/data-table";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import {
  BackLink,
  CmsPage,
  DetailList,
  LabeledField,
  PageHeader,
  Panel,
} from "@/components/cms/page";
import { Button, buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { codeEntry, codeLabel } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";
import { fieldLabel } from "@/i18n/fields";
import { cx } from "@/lib/cx";
import { formatDateTimeWib, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";

export type OrderDetailData = {
  id: string;
  userId: string | null;
  invoice: string;
  status: string;
  phone: string;
  email: string;
  subtotal: string;
  fee: string;
  promoDiscount: string;
  total: string;
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  completedAt: string | null;
  lines: {
    id: string;
    gameName: string;
    skuName: string;
    skuCode: string;
    deliveryType: string;
    qty: number;
    unitPrice: string;
    accountSummary: string;
    nickname: string;
  }[];
  payments: {
    id: string;
    methodName: string;
    methodCode: string;
    gateway: string;
    gatewayRef: string;
    amount: string;
    /** `null` = belum dibayar / nominal belum diketahui. */
    paidAmount: string | null;
    status: string;
    createdAt: string;
  }[];
  events: {
    id: string;
    type: string;
    fromStatus: string | null;
    toStatus: string;
    actor: string;
    createdAt: string;
  }[];
  fulfillments: {
    id: string;
    attempt: number;
    attemptRef: string;
    supplierCode: string;
    supplierName: string;
    supplierRef: string;
    status: string;
    errorKind: string;
    lastError: string;
    serial: string;
    nextRetryAt: string | null;
    finishedAt: string | null;
    createdAt: string;
  }[];
  manualTask: {
    id: string;
    status: string;
    slaDueAt: string;
    notes: string;
    proofKey: string | null;
    proofUrl: string | null;
    assigneeName: string;
    completedAt: string | null;
  } | null;
  refund: { id: string; status: string } | null;
  availableSuppliers: {
    id: string;
    code: string;
    name: string;
    priority: number;
    costPrice: string;
  }[];
};

const STEPS = ["AWAITING_PAYMENT", "PAID", "PROCESSING", "SUCCESS"] as const;

function actionErrorKey(state: FormState) {
  const messages = {
    stillProcessing: "cms.order.actions.stillProcessing",
    paymentIncomplete: "cms.order.actions.paymentIncomplete",
    refundThreshold: "cms.order.actions.refundOverThreshold",
    amount_unknown: "cms.order.actions.amountUnknown",
  } as const;
  const code = state.errors._form;
  return code && code in messages
    ? messages[code as keyof typeof messages]
    : "cms.order.actions.actionFailed";
}

export function OrderDetail({
  locale,
  order,
  backHref,
  pager,
  canRetry,
  canMarkSuccess,
  canRefundBalance,
  canRefundManual,
  csRefundThreshold,
  onRetry,
  onReleaseHold,
  onSwitchSupplier,
  onMarkSuccess,
  onRefundBalance,
  onRefundManual,
  history,
}: {
  locale: Locale;
  order: OrderDetailData;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  canRetry: boolean;
  canMarkSuccess: boolean;
  canRefundBalance: boolean;
  canRefundManual: boolean;
  csRefundThreshold: string | null;
  onRetry: () => Promise<FormState>;
  onReleaseHold: () => Promise<FormState>;
  onSwitchSupplier: (state: FormState, fd: FormData) => Promise<FormState>;
  onMarkSuccess: (state: FormState, fd: FormData) => Promise<FormState>;
  onRefundBalance: (state: FormState, fd: FormData) => Promise<FormState>;
  onRefundManual: (state: FormState, fd: FormData) => Promise<FormState>;
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const [tab, setTab] = useState<"summary" | "fulfillment" | "payments" | "timeline">("summary");
  const [retryState, setRetryState] = useState<FormState>(INITIAL_FORM_STATE);
  const [retryPending, startRetry] = useTransition();
  const [showSwitch, setShowSwitch] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [showRefundBalance, setShowRefundBalance] = useState(false);
  const [showRefundManual, setShowRefundManual] = useState(false);
  const [switchState, switchAction, switchPending] = useActionState(
    onSwitchSupplier,
    INITIAL_FORM_STATE,
  );
  const [manualState, manualAction, manualPending] = useActionState(
    onMarkSuccess,
    INITIAL_FORM_STATE,
  );
  const [refundBalState, refundBalAction, refundBalPending] = useActionState(
    onRefundBalance,
    INITIAL_FORM_STATE,
  );
  const [refundManState, refundManAction, refundManPending] = useActionState(
    onRefundManual,
    INITIAL_FORM_STATE,
  );

  const deliveryType = order.lines[0]?.deliveryType ?? "AUTO";
  const canDoRetry =
    canRetry &&
    deliveryType === "AUTO" &&
    (order.status === "FAILED" || order.status === "PROCESSING" || order.status === "PAID");
  const canDoReleaseHold = canRetry && order.status === "ON_HOLD";
  const canDoMarkSuccess =
    canMarkSuccess &&
    order.status !== "SUCCESS" &&
    order.status !== "AWAITING_PAYMENT" &&
    order.status !== "EXPIRED" &&
    order.status !== "CANCELLED" &&
    order.status !== "REFUNDED";
  const refundableStatus =
    order.status === "FAILED" ||
    order.status === "ON_HOLD" ||
    order.status === "PAID" ||
    order.status === "MANUAL_QUEUE";
  const canDoRefundBalance = canRefundBalance && order.userId !== null && refundableStatus;
  const canDoRefundManual = canRefundManual && refundableStatus;

  return (
    <CmsPage width="detail">
      {/* Header record (09 §2.2) */}
      <div className="border-b border-steel pb-4">
        <BackLink href={backHref}>{t("cms.form.back")}</BackLink>
        <PageHeader
          mono
          title={order.invoice}
          badge={<CodeLabel domain="orderStatus" code={order.status} locale={locale} />}
          actions={
            <>
              {order.manualTask ? (
                <Link
                  href={localePath(locale, "/cms/orders/manual")}
                  className={buttonClasses({ variant: "secondary", size: "sm" })}
                >
                  {t("cms.items.ordersManual")}
                </Link>
              ) : null}
              {order.refund ? (
                <Link
                  href={localePath(locale, `/cms/orders/refunds/${order.refund.id}`)}
                  className={buttonClasses({ variant: "secondary", size: "sm" })}
                >
                  {t("cms.items.ordersRefunds")}:{" "}
                  {codeLabel("refundStatus", order.refund.status, locale)}
                </Link>
              ) : null}
              {pager ? (
                <div className="flex items-center gap-1 text-[13px] text-fog">
                  <span
                    aria-label={t("cms.form.pager", { current: pager.current, total: pager.total })}
                  >
                    {pager.current}/{pager.total}
                  </span>
                  {pager.prevHref ? (
                    <Link
                      href={pager.prevHref}
                      aria-label={t("cms.form.prevRecord")}
                      className="grid size-9 place-items-center border border-steel text-bone hover:border-bone"
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                    </Link>
                  ) : null}
                  {pager.nextHref ? (
                    <Link
                      href={pager.nextHref}
                      aria-label={t("cms.form.nextRecord")}
                      className="grid size-9 place-items-center border border-steel text-bone hover:border-bone"
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </>
          }
        />
      </div>

      {/* Status bar gaya Odoo (sama dengan FormPage) + tombol aksi */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <ol className="cms-scroll-x flex pl-px" aria-label={fieldLabel("order.status", locale)}>
          {[
            ...STEPS,
            ...(STEPS.includes(order.status as (typeof STEPS)[number]) ? [] : [order.status]),
          ].map((st) => {
            const current = order.status === st;
            return (
              <li
                key={st}
                aria-current={current ? "step" : undefined}
                className={cx(
                  "relative -ml-px shrink-0 border px-3 py-1.5 text-[13px] whitespace-nowrap",
                  current
                    ? cx("z-10 font-semibold", CODE_FILL[codeEntry("orderStatus", st).tone])
                    : "border-steel bg-carbon font-medium text-fog",
                )}
              >
                {codeLabel("orderStatus", st, locale)}
              </li>
            );
          })}
        </ol>
        <div className="ml-auto flex flex-wrap gap-2 max-[600px]:ml-0 max-[600px]:w-full max-[600px]:*:grow">
          {canDoReleaseHold ? (
            <Button
              size="sm"
              data-testid="cms-order-release-hold"
              loading={retryPending}
              loadingLabel={t("cms.order.actions.releaseHold")}
              onClick={() =>
                startRetry(async () => {
                  setRetryState(await onReleaseHold());
                })
              }
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              {t("cms.order.actions.releaseHold")}
            </Button>
          ) : null}
          {canDoRetry ? (
            <Button
              size="sm"
              variant="secondary"
              data-testid="cms-order-retry"
              loading={retryPending}
              loadingLabel={t("cms.order.actions.retry")}
              onClick={() =>
                startRetry(async () => {
                  setRetryState(await onRetry());
                })
              }
            >
              <RefreshCw size={14} aria-hidden="true" />
              {t("cms.order.actions.retry")}
            </Button>
          ) : null}
          {canDoRetry && order.availableSuppliers.length > 0 ? (
            <Button
              size="sm"
              variant="secondary"
              data-testid="cms-order-switch-open"
              onClick={() => {
                setShowSwitch((v) => !v);
                setShowManualModal(false);
              }}
            >
              <Shuffle size={14} aria-hidden="true" />
              {t("cms.order.actions.switchSupplier")}
            </Button>
          ) : null}
          {canDoMarkSuccess ? (
            <Button
              size="sm"
              data-testid="cms-order-mark-success-open"
              onClick={() => {
                setShowManualModal((v) => !v);
                setShowSwitch(false);
                setShowRefundBalance(false);
                setShowRefundManual(false);
              }}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              {t("cms.order.actions.markSuccess")}
            </Button>
          ) : null}
          {canDoRefundBalance ? (
            <Button
              size="sm"
              variant="danger"
              data-testid="cms-order-refund-balance-open"
              onClick={() => {
                setShowRefundBalance((v) => !v);
                setShowRefundManual(false);
                setShowSwitch(false);
                setShowManualModal(false);
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              {t("cms.order.actions.refundBalance")}
            </Button>
          ) : null}
          {canDoRefundManual ? (
            <Button
              size="sm"
              variant="danger"
              data-testid="cms-order-refund-manual-open"
              onClick={() => {
                setShowRefundManual((v) => !v);
                setShowRefundBalance(false);
                setShowSwitch(false);
                setShowManualModal(false);
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              {t("cms.order.actions.refundManual")}
            </Button>
          ) : null}
        </div>
      </div>

      {retryState.status === "error" ? (
        <p role="alert" className="border border-peach bg-carbon px-3 py-2 text-[13px] text-peach">
          {t(actionErrorKey(retryState))}
        </p>
      ) : null}

      {/* Form inline Ganti supplier */}
      {showSwitch ? (
        <form
          action={switchAction}
          data-testid="cms-switch-supplier-form"
          className="flex max-w-[720px] flex-wrap items-end gap-3 border border-steel bg-carbon p-5 max-[600px]:p-4"
        >
          <LabeledField
            label={t("cms.order.actions.chooseSupplier")}
            htmlFor="switch-supplier-select"
            className="min-w-0 flex-1 basis-[280px]"
          >
            <Combobox
              id="switch-supplier-select"
              name="supplierId"
              required
              defaultValue={order.availableSuppliers[0]?.id ?? ""}
              options={order.availableSuppliers.map((s) => ({
                value: s.id,
                label: `#${s.priority} · ${s.code} (${s.name}) — ${formatMoney(BigInt(s.costPrice), locale)}`,
              }))}
              placeholder={t("cms.combobox.search")}
              emptyText={t("cms.combobox.empty")}
              clearLabel={t("cms.combobox.clear")}
            />
          </LabeledField>
          <Button
            type="submit"
            loading={switchPending}
            loadingLabel={t("cms.form.saving")}
            data-testid="cms-switch-submit"
          >
            {t("cms.order.actions.confirmSwitch")}
          </Button>
          {switchState.status === "error" ? (
            <p className="w-full text-[13px] text-peach">{t(actionErrorKey(switchState))}</p>
          ) : null}
        </form>
      ) : null}

      {/* Panel Tandai Sukses Manual (wajib upload bukti screenshot) */}
      {showManualModal ? (
        <form
          action={manualAction}
          data-testid="cms-manual-success-form"
          className="max-w-[720px] space-y-4 border border-volt bg-carbon p-5 max-[600px]:p-4"
        >
          <h2 className="t-h3">{t("cms.order.actions.markSuccess")}</h2>
          <p className="text-[13px] text-fog">{t("cms.order.actions.proofRequiredHint")}</p>
          {order.manualTask?.proofKey ? (
            <input type="hidden" name="existingProofKey" value={order.manualTask.proofKey} />
          ) : null}
          <LabeledField
            label={t("cms.order.actions.proofFile")}
            htmlFor="manual-proof-file"
            error={manualState.errors.proof ? t("cms.order.actions.proofRequiredError") : undefined}
          >
            <input
              id="manual-proof-file"
              data-testid="cms-manual-proof-input"
              type="file"
              name="proof"
              accept="image/png,image/jpeg,image/webp"
              className={fileCls}
            />
          </LabeledField>
          <LabeledField label={t("cms.order.actions.notes")} htmlFor="manual-notes">
            <input
              id="manual-notes"
              type="text"
              name="notes"
              maxLength={300}
              defaultValue={order.manualTask?.notes ?? ""}
              className={inputCls(false, "h-11")}
            />
          </LabeledField>
          {manualState.errors._form ? (
            <p className="text-[13px] text-peach">{t(actionErrorKey(manualState))}</p>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              loading={manualPending}
              loadingLabel={t("cms.form.saving")}
              data-testid="cms-manual-submit"
            >
              {t("cms.order.actions.confirmManualSuccess")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowManualModal(false)}
            >
              {t("cms.form.discard")}
            </Button>
          </div>
        </form>
      ) : null}

      {/* Panel Refund ke Saldo */}
      {showRefundBalance ? (
        <form
          action={refundBalAction}
          data-testid="cms-refund-balance-form"
          className="max-w-[720px] space-y-4 border border-peach bg-carbon p-5 max-[600px]:p-4"
        >
          <h2 className="t-h3">{t("cms.order.actions.refundBalance")}</h2>
          {csRefundThreshold ? (
            <p className="text-[12px] text-fog">
              {t("cms.order.actions.csLimitHint", {
                amount: formatMoney(BigInt(csRefundThreshold), locale),
              })}
            </p>
          ) : null}
          <LabeledField
            label={t("cms.order.actions.refundReason")}
            htmlFor="refund-balance-reason"
            required
          >
            <input
              id="refund-balance-reason"
              data-testid="cms-refund-balance-reason"
              type="text"
              name="reason"
              required
              maxLength={300}
              className={inputCls(false, "h-11")}
            />
          </LabeledField>
          {refundBalState.status === "error" ? (
            <p className="text-[13px] text-peach">{t(actionErrorKey(refundBalState))}</p>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              variant="danger-solid"
              loading={refundBalPending}
              loadingLabel={t("cms.form.saving")}
              data-testid="cms-refund-balance-submit"
            >
              {t("cms.order.actions.confirmRefund")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowRefundBalance(false)}
            >
              {t("cms.form.discard")}
            </Button>
          </div>
        </form>
      ) : null}

      {/* Panel Refund Manual (bank/ewallet) */}
      {showRefundManual ? (
        <form
          action={refundManAction}
          data-testid="cms-refund-manual-form"
          className="max-w-[720px] space-y-4 border border-peach bg-carbon p-5 max-[600px]:p-4"
        >
          <h2 className="t-h3">{t("cms.order.actions.refundManual")}</h2>
          <LabeledField
            label={t("cms.order.actions.refundReason")}
            htmlFor="refund-manual-reason"
            required
          >
            <input
              id="refund-manual-reason"
              type="text"
              name="reason"
              required
              maxLength={300}
              className={inputCls(false, "h-11")}
            />
          </LabeledField>
          <LabeledField label={t("cms.order.actions.proofFile")} htmlFor="refund-manual-proof">
            <input
              id="refund-manual-proof"
              type="file"
              name="proof"
              accept="image/png,image/jpeg,image/webp"
              className={fileCls}
            />
          </LabeledField>
          {refundManState.status === "error" ? (
            <p className="text-[13px] text-peach">{t(actionErrorKey(refundManState))}</p>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              variant="danger-solid"
              loading={refundManPending}
              loadingLabel={t("cms.form.saving")}
              data-testid="cms-refund-manual-submit"
            >
              {t("cms.order.actions.confirmRefund")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowRefundManual(false)}
            >
              {t("cms.form.discard")}
            </Button>
          </div>
        </form>
      ) : null}

      {/* Tabs */}
      <div role="tablist" className="cms-scroll-x flex border-b border-steel">
        {(
          [
            ["summary", t("cms.order.tabs.summary")],
            ["fulfillment", t("cms.order.tabs.fulfillment")],
            ["payments", t("cms.order.tabs.payments")],
            ["timeline", t("cms.order.tabs.timeline")],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cx(
              "min-h-11 shrink-0 border-b-2 px-4 text-[14px] font-semibold whitespace-nowrap transition-colors",
              tab === id ? "border-volt text-bone" : "border-transparent text-fog hover:text-bone",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "summary" ? (
        <>
          <Panel title={t("cms.order.sections.buyer")}>
            <DetailList
              items={[
                { label: fieldLabel("order.phone", locale), value: order.phone, mono: true },
                { label: fieldLabel("order.email", locale), value: order.email || "–" },
                {
                  label: fieldLabel("order.createdAt", locale),
                  value: formatDateTimeWib(new Date(order.createdAt)),
                },
                {
                  label: fieldLabel("order.expiresAt", locale),
                  value: formatDateTimeWib(new Date(order.expiresAt)),
                },
              ]}
            />
          </Panel>

          <Panel title={t("cms.order.sections.lines")}>
            <DataTable
              label={t("cms.order.sections.lines")}
              rows={order.lines}
              rowKey={(l) => l.id}
              empty="–"
              columns={[
                {
                  key: "product",
                  label: fieldLabel("order.product", locale),
                  wrap: true,
                  cell: (l) => (
                    <>
                      <div className="font-medium">
                        {l.gameName} · {l.skuName}
                      </div>
                      <div className="text-[12px] text-fog">
                        <span className="font-mono">{l.skuCode}</span> ·{" "}
                        {codeLabel("deliveryType", l.deliveryType, locale)}
                      </div>
                    </>
                  ),
                },
                {
                  key: "account",
                  label: fieldLabel("order.account", locale),
                  wrap: true,
                  cell: (l) => [l.nickname, l.accountSummary].filter(Boolean).join(" · ") || "–",
                },
                {
                  key: "price",
                  label: fieldLabel("order.subtotal", locale),
                  align: "right",
                  cell: (l) => formatMoney(BigInt(l.unitPrice), locale),
                },
              ]}
            />
            <dl className="mt-4 ml-auto max-w-xs space-y-1.5 text-[14px] max-[600px]:max-w-none">
              <div className="flex justify-between gap-4">
                <dt className="text-fog">{fieldLabel("order.subtotal", locale)}</dt>
                <dd className="num">{formatMoney(BigInt(order.subtotal), locale)}</dd>
              </div>
              {BigInt(order.promoDiscount) > 0n ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-fog">{t("cms.order.promoDiscount")}</dt>
                  <dd className="num">-{formatMoney(BigInt(order.promoDiscount), locale)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-4">
                <dt className="text-fog">{fieldLabel("order.fee", locale)}</dt>
                <dd className="num">{formatMoney(BigInt(order.fee), locale)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-steel pt-2 font-bold">
                <dt>{fieldLabel("order.total", locale)}</dt>
                <dd className="num">{formatMoney(BigInt(order.total), locale)}</dd>
              </div>
            </dl>
          </Panel>
        </>
      ) : tab === "fulfillment" ? (
        <>
          {order.manualTask ? (
            <Panel title={t("cms.order.sections.manualTask")}>
              <DetailList
                items={[
                  {
                    label: t("cms.order.actions.manualStatus"),
                    value: (
                      <CodeLabel
                        domain="manualStatus"
                        code={order.manualTask.status}
                        locale={locale}
                      />
                    ),
                  },
                  {
                    label: t("cms.order.slaDue"),
                    value: formatDateTimeWib(new Date(order.manualTask.slaDueAt)),
                  },
                  {
                    label: t("cms.order.actions.assignee"),
                    value: order.manualTask.assigneeName || "–",
                  },
                  { label: t("cms.order.actions.notes"), value: order.manualTask.notes || "–" },
                ]}
              />
              {order.manualTask.proofUrl ? (
                <div className="mt-4">
                  <div className="mb-1.5 text-[12px] text-fog">
                    {t("cms.order.actions.proofFile")}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.manualTask.proofUrl}
                    alt={order.invoice}
                    className="max-h-64 max-w-full border border-steel object-contain"
                  />
                </div>
              ) : null}
            </Panel>
          ) : null}

          <Panel title={t("cms.order.sections.fulfillments")}>
            <DataTable
              label={t("cms.order.sections.fulfillments")}
              rows={order.fulfillments}
              rowKey={(f) => f.id}
              empty={t("cms.order.noFulfillments")}
              columns={[
                {
                  key: "supplier",
                  label: t("cms.order.supplier"),
                  cell: (f) => (
                    <>
                      <span className="num text-fog">#{f.attempt}</span>{" "}
                      <span className="font-mono text-[12px]">{f.supplierCode}</span>
                    </>
                  ),
                },
                {
                  key: "ref",
                  label: t("cms.order.reference"),
                  cell: (f) => (
                    <span className="font-mono text-[12px] text-fog">{f.attemptRef}</span>
                  ),
                },
                {
                  key: "status",
                  label: fieldLabel("order.status", locale),
                  cell: (f) => (
                    <CodeLabel domain="fulfillmentStatus" code={f.status} locale={locale} />
                  ),
                },
                {
                  key: "result",
                  label: t("cms.order.supplierResult"),
                  wrap: true,
                  cell: (f) =>
                    f.serial ? (
                      <span className="font-mono text-[12px] text-volt">{f.serial}</span>
                    ) : f.lastError ? (
                      <span title={f.errorKind || undefined} className="text-[12px] text-peach">
                        {f.lastError}
                      </span>
                    ) : (
                      "–"
                    ),
                },
              ]}
            />
          </Panel>
        </>
      ) : tab === "payments" ? (
        <Panel title={t("cms.order.sections.payments")}>
          <DataTable
            label={t("cms.order.sections.payments")}
            rows={order.payments}
            rowKey={(p) => p.id}
            empty="–"
            columns={[
              {
                key: "method",
                label: fieldLabel("order.method", locale),
                cell: (p) => p.methodName,
              },
              {
                key: "gateway",
                label: t("cms.order.gateway"),
                cell: (p) => <span className="font-mono text-[12px] text-fog">{p.gateway}</span>,
              },
              {
                key: "ref",
                label: t("cms.order.reference"),
                wrap: true,
                cell: (p) => (
                  <span className="font-mono text-[12px] text-fog">{p.gatewayRef || "–"}</span>
                ),
              },
              {
                key: "status",
                label: fieldLabel("order.status", locale),
                cell: (p) => <CodeLabel domain="paymentStatus" code={p.status} locale={locale} />,
              },
              {
                key: "amount",
                label: fieldLabel("order.total", locale),
                align: "right",
                cell: (p) => formatMoney(BigInt(p.amount), locale),
              },
              {
                key: "paidAmount",
                label: t("cms.order.paidAmount"),
                align: "right",
                cell: (p) => (
                  <span className={p.paidAmount && p.paidAmount !== p.amount ? "text-peach" : ""}>
                    {p.paidAmount ? formatMoney(BigInt(p.paidAmount), locale) : "–"}
                  </span>
                ),
              },
            ]}
          />
        </Panel>
      ) : (
        <Panel title={t("cms.order.sections.events")}>
          {order.events.length === 0 ? (
            <p className="text-[14px] text-fog">{t("cms.order.noEvents")}</p>
          ) : (
            <ul className="divide-y divide-steel">
              {order.events.map((ev) => (
                <li
                  key={ev.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3 text-[13.5px]"
                >
                  <time dateTime={ev.createdAt} className="num text-[12px] text-fog">
                    {formatDateTimeWib(new Date(ev.createdAt))}
                  </time>
                  <span className="font-medium" title={ev.type}>
                    {codeLabel("orderEvent", ev.type, locale)}
                  </span>
                  <CodeLabel domain="orderStatus" code={ev.toStatus} locale={locale} />
                  <span className="ml-auto text-[12px] [overflow-wrap:anywhere] text-fog">
                    {ev.actor}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {history ? <Panel>{history}</Panel> : null}
    </CmsPage>
  );
}
