"use client";

import {
  ArrowLeft,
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
import { CodeLabel } from "@/components/cms/code-label";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { Button, buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { codeLabel } from "@/i18n/codes";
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
    <div className="px-6 py-5 max-[600px]:px-3">
      {/* Header record (09 §2.2) */}
      <div className="flex flex-wrap items-center gap-3 border-b border-steel pb-4">
        <Link href={backHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
          <ArrowLeft size={15} aria-hidden="true" />
          {t("cms.form.back")}
        </Link>
        <h1 className="font-mono text-[20px] font-semibold">{order.invoice}</h1>
        <CodeLabel domain="orderStatus" code={order.status} locale={locale} />
        {order.manualTask ? (
          <Link
            href={localePath(locale, "/cms/orders/manual")}
            className="border border-steel px-2.5 py-1 text-[12px] text-bone hover:border-volt"
          >
            {t("cms.items.ordersManual")}
          </Link>
        ) : null}
        {order.refund ? (
          <Link
            href={localePath(locale, `/cms/orders/refunds/${order.refund.id}`)}
            className="border border-steel px-2.5 py-1 text-[12px] text-bone hover:border-volt"
          >
            {t("cms.items.ordersRefunds")}: {codeLabel("refundStatus", order.refund.status, locale)}
          </Link>
        ) : null}
        {pager ? (
          <div className="ml-auto flex items-center gap-2 text-[13px] text-fog">
            <span>{t("cms.form.pager", { current: pager.current, total: pager.total })}</span>
            {pager.prevHref ? (
              <Link
                href={pager.prevHref}
                aria-label={t("cms.form.prevRecord")}
                className="grid size-8 place-items-center border border-steel hover:border-bone"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </Link>
            ) : null}
            {pager.nextHref ? (
              <Link
                href={pager.nextHref}
                aria-label={t("cms.form.nextRecord")}
                className="grid size-8 place-items-center border border-steel hover:border-bone"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Status bar gaya Odoo + Tombol Aksi (Batch 06) */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* Langkah aktif = label isi penuh + bingkai tebal; langkah lain teks abu (tidak
            berebut perhatian). */}
        {STEPS.map((st) =>
          order.status === st ? (
            <div key={st} aria-current="step" className="border-2 border-bone p-0.5">
              <CodeLabel
                domain="orderStatus"
                code={st}
                locale={locale}
                className="px-3 py-1.5 text-[12px]"
              />
            </div>
          ) : (
            <div
              key={st}
              className="border border-steel px-3 py-1.5 text-[12px] font-semibold text-fog uppercase"
            >
              {codeLabel("orderStatus", st, locale)}
            </div>
          ),
        )}
        {!STEPS.includes(order.status as (typeof STEPS)[number]) ? (
          <div className="border border-peach px-3 py-1.5 text-[12px] font-semibold">
            <CodeLabel domain="orderStatus" code={order.status} locale={locale} />
          </div>
        ) : null}
        <div className="ml-auto flex flex-wrap gap-2">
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
        <p className="mt-3 border border-peach bg-carbon px-3 py-2 text-[13px] text-peach">
          {t(
            retryState.errors._form === "stillProcessing"
              ? "cms.order.actions.stillProcessing"
              : "cms.order.actions.actionFailed",
          )}
        </p>
      ) : null}

      {/* Form inline Ganti supplier */}
      {showSwitch ? (
        <form
          action={switchAction}
          data-testid="cms-switch-supplier-form"
          className="mt-4 flex flex-wrap items-end gap-3 border border-steel bg-graphite p-4"
        >
          <div className="min-w-[240px] flex-1">
            <label htmlFor="switch-supplier-select" className="mb-1.5 block text-[12px] text-fog">
              {t("cms.order.actions.chooseSupplier")}
            </label>
            <Combobox
              id="switch-supplier-select"
              name="supplierId"
              required
              compact
              defaultValue={order.availableSuppliers[0]?.id ?? ""}
              options={order.availableSuppliers.map((s) => ({
                value: s.id,
                label: `#${s.priority} · ${s.code} (${s.name}) — ${formatMoney(BigInt(s.costPrice), locale)}`,
              }))}
              placeholder={t("cms.combobox.search")}
              emptyText={t("cms.combobox.empty")}
              clearLabel={t("cms.combobox.clear")}
            />
          </div>
          <Button
            type="submit"
            size="sm"
            loading={switchPending}
            loadingLabel={t("cms.form.saving")}
            data-testid="cms-switch-submit"
          >
            {t("cms.order.actions.confirmSwitch")}
          </Button>
          {switchState.status === "error" ? (
            <p className="w-full text-[13px] text-peach">
              {t(
                switchState.errors._form === "stillProcessing"
                  ? "cms.order.actions.stillProcessing"
                  : "cms.order.actions.actionFailed",
              )}
            </p>
          ) : null}
        </form>
      ) : null}

      {/* Panel Tandai Sukses Manual (wajib upload bukti screenshot) */}
      {showManualModal ? (
        <form
          action={manualAction}
          data-testid="cms-manual-success-form"
          className="mt-4 space-y-3 border border-volt bg-graphite p-4"
        >
          <div className="t-micro text-volt">{t("cms.order.actions.markSuccess")}</div>
          <p className="text-[13px] text-fog">{t("cms.order.actions.proofRequiredHint")}</p>
          {order.manualTask?.proofKey ? (
            <input type="hidden" name="existingProofKey" value={order.manualTask.proofKey} />
          ) : null}
          <div>
            <label htmlFor="manual-proof-file" className="mb-1 block text-[13px] text-bone">
              {t("cms.order.actions.proofFile")}
            </label>
            <input
              id="manual-proof-file"
              data-testid="cms-manual-proof-input"
              type="file"
              name="proof"
              accept="image/png,image/jpeg,image/webp"
              className="block w-full border border-steel bg-carbon px-3 py-2 text-[13px] text-bone"
            />
            {manualState.errors.proof ? (
              <p className="mt-1 text-[12px] text-peach">
                {t("cms.order.actions.proofRequiredError")}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="manual-notes" className="mb-1 block text-[13px] text-bone">
              {t("cms.order.actions.notes")}
            </label>
            <input
              id="manual-notes"
              type="text"
              name="notes"
              maxLength={300}
              defaultValue={order.manualTask?.notes ?? ""}
              className="h-10 w-full border border-steel bg-carbon px-3 text-[14px] text-bone"
            />
          </div>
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
          className="mt-4 space-y-3 border border-peach bg-graphite p-4"
        >
          <div className="t-micro text-peach">{t("cms.order.actions.refundBalance")}</div>
          {csRefundThreshold ? (
            <p className="text-[12px] text-fog">
              {t("cms.order.actions.csLimitHint", {
                amount: formatMoney(BigInt(csRefundThreshold), locale),
              })}
            </p>
          ) : null}
          <div>
            <label htmlFor="refund-balance-reason" className="mb-1 block text-[13px] text-bone">
              {t("cms.order.actions.refundReason")}
            </label>
            <input
              id="refund-balance-reason"
              data-testid="cms-refund-balance-reason"
              type="text"
              name="reason"
              required
              maxLength={300}
              className="h-10 w-full border border-steel bg-carbon px-3 text-[14px] text-bone"
            />
          </div>
          {refundBalState.status === "error" ? (
            <p className="text-[13px] text-peach">
              {refundBalState.errors._form === "refundThreshold"
                ? t("cms.order.actions.refundOverThreshold")
                : t("cms.order.actions.actionFailed")}
            </p>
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
          className="mt-4 space-y-3 border border-peach bg-graphite p-4"
        >
          <div className="t-micro text-peach">{t("cms.order.actions.refundManual")}</div>
          <div>
            <label htmlFor="refund-manual-reason" className="mb-1 block text-[13px] text-bone">
              {t("cms.order.actions.refundReason")}
            </label>
            <input
              id="refund-manual-reason"
              type="text"
              name="reason"
              required
              maxLength={300}
              className="h-10 w-full border border-steel bg-carbon px-3 text-[14px] text-bone"
            />
          </div>
          <div>
            <label htmlFor="refund-manual-proof" className="mb-1 block text-[13px] text-bone">
              {t("cms.order.actions.proofFile")}
            </label>
            <input
              id="refund-manual-proof"
              type="file"
              name="proof"
              accept="image/png,image/jpeg,image/webp"
              className="block w-full border border-steel bg-carbon px-3 py-2 text-[13px] text-bone"
            />
          </div>
          {refundManState.status === "error" ? (
            <p className="text-[13px] text-peach">{t("cms.order.actions.actionFailed")}</p>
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
      <div role="tablist" className="mt-5 flex overflow-x-auto border-b border-steel">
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
              "h-10 shrink-0 border-b-2 px-4 text-[14px] font-medium transition-colors",
              tab === id ? "border-volt text-bone" : "border-transparent text-fog hover:text-bone",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "summary" ? (
        <div className="mt-5 space-y-6">
          <section className="border border-steel bg-carbon p-5">
            <h2 className="t-h3 mb-4">{t("cms.order.sections.buyer")}</h2>
            <dl className="grid grid-cols-2 gap-4 text-[14px] max-[600px]:grid-cols-1">
              <div>
                <dt className="text-[12px] text-fog">{fieldLabel("order.phone", locale)}</dt>
                <dd className="mt-1 font-mono">{order.phone}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-fog">{fieldLabel("order.email", locale)}</dt>
                <dd className="mt-1">{order.email || "–"}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-fog">{fieldLabel("order.createdAt", locale)}</dt>
                <dd className="mt-1">{formatDateTimeWib(new Date(order.createdAt))}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-fog">{fieldLabel("order.expiresAt", locale)}</dt>
                <dd className="mt-1">{formatDateTimeWib(new Date(order.expiresAt))}</dd>
              </div>
            </dl>
          </section>

          <section className="border border-steel bg-carbon p-5">
            <h2 className="t-h3 mb-4">{t("cms.order.sections.lines")}</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-steel text-left text-fog">
                    <th className="py-2 pr-3">{fieldLabel("order.product", locale)}</th>
                    <th className="py-2 pr-3">{fieldLabel("order.account", locale)}</th>
                    <th className="py-2 text-right">{fieldLabel("order.subtotal", locale)}</th>
                  </tr>
                </thead>
                <tbody>
                  {order.lines.map((l) => (
                    <tr key={l.id} className="border-b border-steel">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium">
                          {l.gameName} · {l.skuName}
                        </div>
                        <div className="font-mono text-[12px] text-fog">
                          {l.skuCode} · {l.deliveryType}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        {l.nickname
                          ? `${l.nickname} · ${l.accountSummary}`
                          : l.accountSummary || "–"}
                      </td>
                      <td className="num py-2.5 text-right font-medium">
                        {formatMoney(BigInt(l.unitPrice), locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="mt-4 ml-auto max-w-xs space-y-1.5 text-[14px]">
              <div className="flex justify-between">
                <dt className="text-fog">{fieldLabel("order.subtotal", locale)}</dt>
                <dd className="num">{formatMoney(BigInt(order.subtotal), locale)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-fog">{fieldLabel("order.fee", locale)}</dt>
                <dd className="num">{formatMoney(BigInt(order.fee), locale)}</dd>
              </div>
              <div className="flex justify-between border-t border-steel pt-2 font-bold">
                <dt>{fieldLabel("order.total", locale)}</dt>
                <dd className="num">{formatMoney(BigInt(order.total), locale)}</dd>
              </div>
            </dl>
          </section>
        </div>
      ) : tab === "fulfillment" ? (
        <div className="mt-5 space-y-5">
          {order.manualTask ? (
            <section className="border border-steel bg-carbon p-5">
              <h2 className="t-h3 mb-3">{t("cms.order.sections.manualTask")}</h2>
              <dl className="grid grid-cols-2 gap-4 text-[13.5px] max-[600px]:grid-cols-1">
                <div>
                  <dt className="text-[12px] text-fog">{t("cms.order.actions.manualStatus")}</dt>
                  <dd className="mt-1 font-mono">{order.manualTask.status}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-fog">SLA</dt>
                  <dd className="mt-1">{formatDateTimeWib(new Date(order.manualTask.slaDueAt))}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-fog">{t("cms.order.actions.assignee")}</dt>
                  <dd className="mt-1">{order.manualTask.assigneeName || "–"}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-fog">{t("cms.order.actions.notes")}</dt>
                  <dd className="mt-1">{order.manualTask.notes || "–"}</dd>
                </div>
              </dl>
              {order.manualTask.proofUrl ? (
                <div className="mt-4">
                  <div className="mb-1.5 text-[12px] text-fog">
                    {t("cms.order.actions.proofFile")}
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={order.manualTask.proofUrl}
                    alt={order.invoice}
                    className="max-h-64 border border-steel object-contain"
                  />
                </div>
              ) : null}
            </section>
          ) : null}

          <section className="border border-steel bg-carbon p-5">
            <h2 className="t-h3 mb-4">{t("cms.order.sections.fulfillments")}</h2>
            {order.fulfillments.length === 0 ? (
              <p className="text-[14px] text-fog">{t("cms.order.noFulfillments")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13.5px]">
                  <thead>
                    <tr className="border-b border-steel text-left text-fog">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Supplier</th>
                      <th className="py-2 pr-3">Ref</th>
                      <th className="py-2 pr-3">{fieldLabel("order.status", locale)}</th>
                      <th className="py-2 pr-3">SN / Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.fulfillments.map((f) => (
                      <tr key={f.id} className="border-b border-steel">
                        <td className="num py-2.5 pr-3">{f.attempt}</td>
                        <td className="py-2.5 pr-3">
                          <span className="font-mono text-[12px]">{f.supplierCode}</span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[12px] text-fog">
                          {f.attemptRef}
                        </td>
                        <td className="py-2.5 pr-3">
                          <CodeLabel domain="fulfillmentStatus" code={f.status} locale={locale} />
                        </td>
                        <td className="py-2.5 pr-3 text-[12px]">
                          {f.serial ? (
                            <span className="font-mono text-volt">{f.serial}</span>
                          ) : f.lastError ? (
                            <span className="text-peach">
                              [{f.errorKind}] {f.lastError}
                            </span>
                          ) : (
                            "–"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : tab === "payments" ? (
        <section className="mt-5 border border-steel bg-carbon p-5">
          <h2 className="t-h3 mb-4">{t("cms.order.sections.payments")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-steel text-left text-fog">
                  <th className="py-2 pr-3">{fieldLabel("order.method", locale)}</th>
                  <th className="py-2 pr-3">Gateway</th>
                  <th className="py-2 pr-3">Ref</th>
                  <th className="py-2 pr-3">{fieldLabel("order.status", locale)}</th>
                  <th className="py-2 text-right">{fieldLabel("order.total", locale)}</th>
                </tr>
              </thead>
              <tbody>
                {order.payments.map((p) => (
                  <tr key={p.id} className="border-b border-steel">
                    <td className="py-2.5 pr-3">{p.methodName}</td>
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-fog">{p.gateway}</td>
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-fog">
                      {p.gatewayRef || "–"}
                    </td>
                    <td className="py-2.5 pr-3">
                      <CodeLabel domain="paymentStatus" code={p.status} locale={locale} />
                    </td>
                    <td className="num py-2.5 text-right">
                      {formatMoney(BigInt(p.amount), locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="mt-5 border border-steel bg-carbon p-5">
          <h2 className="t-h3 mb-4">{t("cms.order.sections.events")}</h2>
          {order.events.length === 0 ? (
            <p className="text-[14px] text-fog">{t("cms.order.noEvents")}</p>
          ) : (
            <ul className="divide-y divide-steel">
              {order.events.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center gap-3 py-3 text-[13.5px]">
                  <span className="font-mono text-[12px] text-fog">
                    {formatDateTimeWib(new Date(ev.createdAt))}
                  </span>
                  <span className="font-medium">{ev.type}</span>
                  <CodeLabel domain="orderStatus" code={ev.toStatus} locale={locale} />
                  <span className="ml-auto font-mono text-[12px] text-fog">{ev.actor}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {history ? <div className="mt-6">{history}</div> : null}
    </div>
  );
}
