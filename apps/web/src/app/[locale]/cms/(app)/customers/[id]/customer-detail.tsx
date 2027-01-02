"use client";

import type { Route } from "next";
import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";

import { Combobox } from "@/components/cms/combobox";
import { CodeLabel } from "@/components/cms/code-label";
import { inputCls } from "@/components/cms/control";
import { DataTable } from "@/components/cms/data-table";
import {
  BackLink,
  CmsPage,
  LabeledField,
  PageHeader,
  Panel,
  SignedMoney,
  StatTile,
} from "@/components/cms/page";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
import { createTranslator, type Locale } from "@/i18n";
import { codeLabel, codeOptions } from "@/i18n/codes";
import { COUNTRY_CODES, countryCodeOf } from "@/lib/checkout/account";
import { formatDateTimeWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";

export type CmsCustomerDetailData = {
  id: string;
  name: string;
  email: string;
  phone: string;
  tier: string;
  balance: string;
  pointBalance: number;
  createdAt: string;
  walletEntries: {
    id: string;
    type: string;
    amount: string;
    balanceAfter: string;
    note: string;
    createdAt: string;
  }[];
  pointEntries: {
    id: string;
    type: string;
    amount: number;
    note: string;
    createdAt: string;
  }[];
  adjustRequests: {
    id: string;
    amount: string;
    reason: string;
    status: string;
    requestedByName: string;
    reviewedByName: string;
    reviewNote: string;
    createdAt: string;
  }[];
  orders: {
    id: string;
    invoice: string;
    status: string;
    total: string;
    createdAt: string;
  }[];
};

export function CustomerDetail({
  locale,
  backHref,
  customer,
  canRequestAdjust,
  onRequestAdjust,
  canEdit = false,
  onEdit,
  history,
}: {
  locale: Locale;
  backHref: Route;
  customer: CmsCustomerDetailData;
  canRequestAdjust: boolean;
  onRequestAdjust: (state: FormState, fd: FormData) => Promise<FormState>;
  canEdit?: boolean;
  onEdit?: (state: FormState, fd: FormData) => Promise<FormState>;
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const [adjState, adjAction, adjPending] = useActionState(onRequestAdjust, INITIAL_FORM_STATE);
  const [editState, editAction, editPending] = useActionState(
    onEdit ?? (async () => INITIAL_FORM_STATE),
    INITIAL_FORM_STATE,
  );
  const [editing, setEditing] = useState(false);
  const editErr = (k: string) => {
    const code = editState.status === "error" ? editState.errors[k] : undefined;
    return code ? t(`cms.customer.editErrors.${code === "taken" ? "taken" : "invalid"}`) : null;
  };

  return (
    <CmsPage width="detail">
      <div className="border-b border-steel pb-4">
        <BackLink href={backHref}>{t("cms.form.back")}</BackLink>
        <PageHeader
          title={customer.name || customer.email}
          badge={<CodeLabel domain="priceTier" code={customer.tier} locale={locale} />}
          actions={
            canEdit ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setEditing((v) => !v)}
                aria-expanded={editing}
                data-testid="cms-customer-edit-toggle"
              >
                {t("cms.customer.edit")}
              </Button>
            ) : null
          }
        />
      </div>

      <div className="grid gap-3 min-[721px]:grid-cols-3">
        <section className="min-w-0 border border-steel bg-carbon p-4">
          <h2 className="text-[12px] leading-4 text-fog">{t("cms.customer.profile")}</h2>
          <p className="mt-1.5 text-[14px] [overflow-wrap:anywhere]">{customer.email}</p>
          <p className="num mt-0.5 text-[14px] text-fog">
            {customer.phone ? `+${customer.phone}` : "–"}
          </p>
          <p className="mt-2 text-[12px] text-fog">
            {t("cms.customer.memberSince", {
              date: formatDateTimeWib(new Date(customer.createdAt)),
            })}
          </p>
        </section>
        <StatTile
          label={t("cms.customer.balance")}
          value={formatMoney(BigInt(customer.balance), locale)}
          tone="volt"
          testId="cms-customer-balance"
        />
        <StatTile
          label={t("cms.customer.points")}
          value={formatInteger(customer.pointBalance, locale)}
        />
      </div>

      {canEdit && editing ? (
        <Panel
          title={t("cms.customer.editTitle")}
          intro={t("cms.customer.editNote")}
          className="max-w-[960px]"
        >
          <form
            action={editAction}
            data-testid="cms-customer-edit-form"
            className="grid gap-x-6 gap-y-5 min-[721px]:grid-cols-2"
          >
            {(
              [
                ["name", "text", customer.name, t("cms.customer.fieldName")],
                ["email", "email", customer.email, t("cms.customer.fieldEmail")],
              ] as const
            ).map(([name, type, value, label]) => (
              <LabeledField
                key={name}
                label={label}
                htmlFor={`ce-${name}`}
                required
                error={editErr(name)}
              >
                <input
                  id={`ce-${name}`}
                  name={name}
                  type={type}
                  defaultValue={value}
                  required
                  className={inputCls(Boolean(editErr(name)), "h-11")}
                />
              </LabeledField>
            ))}
            <LabeledField
              label={t("cms.customer.fieldPhone")}
              htmlFor="ce-phone"
              error={editErr("phone")}
            >
              <div className="flex h-11 rounded-xs border border-steel bg-graphite focus-within:border-bone">
                <select
                  name="cc"
                  aria-label={t("cms.customer.countryCode")}
                  defaultValue={countryCodeOf(customer.phone)}
                  className="num border-r border-steel bg-transparent px-2 text-[14px] text-bone"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code} className="bg-graphite">
                      {c.iso} +{c.code}
                    </option>
                  ))}
                </select>
                <input
                  id="ce-phone"
                  name="phone"
                  type="tel"
                  defaultValue={localPhone(customer.phone)}
                  className="min-w-0 flex-1 bg-transparent px-3 text-[14px] text-bone outline-none"
                />
              </div>
            </LabeledField>
            <LabeledField
              label={t("cms.customer.fieldTier")}
              htmlFor="ce-tier"
              required
              width="select"
            >
              <Combobox
                id="ce-tier"
                name="tier"
                required
                defaultValue={customer.tier}
                options={codeOptions("priceTier", locale)}
                placeholder={t("cms.combobox.search")}
                emptyText={t("cms.combobox.empty")}
                clearLabel={t("cms.combobox.clear")}
              />
            </LabeledField>
            <div className="col-span-full flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                loading={editPending}
                loadingLabel={t("cms.form.saving")}
                data-testid="cms-customer-edit-submit"
              >
                {t("cms.customer.editSave")}
              </Button>
              {editState.status === "saved" ? (
                <p role="status" className="text-[13px] text-volt">
                  {t("cms.customer.editSaved")}
                </p>
              ) : editState.status === "error" && editState.errors._form ? (
                <p role="alert" className="text-[13px] text-peach">
                  {t("cms.order.actions.actionFailed")}
                </p>
              ) : null}
            </div>
          </form>
        </Panel>
      ) : null}

      {canRequestAdjust ? (
        <Panel title={t("cms.customer.adjustTitle")} className="max-w-[960px]">
          <form
            action={adjAction}
            data-testid="cms-wallet-adjust-form"
            className="grid gap-x-4 gap-y-5 min-[721px]:grid-cols-[200px_1fr_auto] min-[721px]:items-end"
          >
            <LabeledField label={t("cms.customer.adjustAmount")} htmlFor="adj-amount" required>
              <input
                id="adj-amount"
                data-testid="cms-adjust-amount"
                name="amount"
                type="text"
                inputMode="numeric"
                required
                placeholder="50000 / -25000"
                className={inputCls(false, "num h-11")}
              />
            </LabeledField>
            <LabeledField label={t("cms.customer.adjustReason")} htmlFor="adj-reason" required>
              <input
                id="adj-reason"
                data-testid="cms-adjust-reason"
                name="reason"
                type="text"
                required
                maxLength={300}
                className={inputCls(false, "h-11")}
              />
            </LabeledField>
            <Button
              type="submit"
              data-testid="cms-adjust-submit"
              loading={adjPending}
              loadingLabel={t("cms.form.saving")}
            >
              {t("cms.customer.adjustSubmit")}
            </Button>
          </form>
          {adjState.status === "saved" ? (
            <p role="status" className="mt-3 text-[13px] text-volt">
              {t("cms.customer.adjustRequested")}
            </p>
          ) : adjState.status === "error" ? (
            <p role="alert" className="mt-3 text-[13px] text-peach">
              {t("cms.order.actions.actionFailed")}
            </p>
          ) : null}
        </Panel>
      ) : null}

      <div className="grid items-start gap-4 min-[1180px]:grid-cols-2">
        <Panel title={t("cms.customer.walletHistory")}>
          {customer.walletEntries.length === 0 ? (
            <p className="text-[13px] text-fog">–</p>
          ) : (
            <ul className="divide-y divide-steel text-[13.5px]">
              {customer.walletEntries.map((e) => (
                <li key={e.id} className="flex items-start justify-between gap-4 py-2.5">
                  <div className="min-w-0">
                    <span className="font-medium">
                      {codeLabel("walletEntryType", e.type, locale)}
                    </span>
                    {e.note ? (
                      <span className="[overflow-wrap:anywhere] text-fog"> · {e.note}</span>
                    ) : null}
                    <div className="num text-[12px] text-fog">
                      {formatDateTimeWib(new Date(e.createdAt))}
                    </div>
                  </div>
                  <SignedMoney amount={BigInt(e.amount)} locale={locale} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t("cms.customer.recentOrders")}>
          {customer.orders.length === 0 ? (
            <p className="text-[13px] text-fog">–</p>
          ) : (
            <ul className="divide-y divide-steel text-[13.5px]">
              {customer.orders.map((o) => (
                <li
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2.5"
                >
                  <div className="min-w-0">
                    <Link
                      href={localePath(locale, `/cms/orders/${o.id}`)}
                      className="font-mono text-bone hover:text-volt"
                    >
                      {o.invoice}
                    </Link>
                    <div className="num text-[12px] text-fog">
                      {formatDateTimeWib(new Date(o.createdAt))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <CodeLabel domain="orderStatus" code={o.status} locale={locale} />
                    <span className="num font-semibold whitespace-nowrap">
                      {formatMoney(BigInt(o.total), locale)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {customer.adjustRequests.length > 0 ? (
        <Panel title={t("cms.items.walletAdjustments")}>
          <DataTable
            label={t("cms.items.walletAdjustments")}
            rows={customer.adjustRequests}
            rowKey={(r) => r.id}
            empty="–"
            columns={[
              {
                key: "reason",
                label: t("cms.customer.adjustReason"),
                wrap: true,
                cell: (r) => <span className="font-medium">{r.reason}</span>,
              },
              {
                key: "requester",
                label: t("cms.customer.requester"),
                cell: (r) => r.requestedByName,
              },
              {
                key: "time",
                label: t("cms.dashboard.colTime"),
                cell: (r) => (
                  <span className="text-fog">{formatDateTimeWib(new Date(r.createdAt))}</span>
                ),
              },
              {
                key: "status",
                label: t("cms.dashboard.colStatus"),
                cell: (r) => (
                  <CodeLabel domain="walletAdjustStatus" code={r.status} locale={locale} />
                ),
              },
              {
                key: "amount",
                label: t("cms.customer.adjustAmount"),
                align: "right",
                cell: (r) => <SignedMoney amount={BigInt(r.amount)} locale={locale} />,
              },
            ]}
          />
        </Panel>
      ) : null}

      {history ? <Panel>{history}</Panel> : null}
    </CmsPage>
  );
}

/** Nomor lokal tanpa kode negara untuk isian form (kode negara dipilih terpisah). */
function localPhone(phone: string): string {
  if (!phone) return "";
  const cc = countryCodeOf(phone);
  return phone.startsWith(cc) ? phone.slice(cc.length) : phone;
}
