"use client";

import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useActionState, type ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { Button, buttonClasses } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { createTranslator, type Locale } from "@/i18n";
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
  history,
}: {
  locale: Locale;
  backHref: Route;
  customer: CmsCustomerDetailData;
  canRequestAdjust: boolean;
  onRequestAdjust: (state: FormState, fd: FormData) => Promise<FormState>;
  history?: ReactNode;
}) {
  const t = createTranslator(locale);
  const [adjState, adjAction, adjPending] = useActionState(onRequestAdjust, INITIAL_FORM_STATE);

  return (
    <div className="px-6 py-5 max-[600px]:px-3">
      <div className="flex flex-wrap items-center gap-3 border-b border-steel pb-4">
        <Link href={backHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
          <ArrowLeft size={15} aria-hidden="true" />
          {t("cms.form.back")}
        </Link>
        <h1 className="t-h2">{customer.name || customer.email}</h1>
        <CodeLabel domain="priceTier" code={customer.tier} locale={locale} />
      </div>

      <div className="mt-5 grid gap-4 min-[721px]:grid-cols-3">
        <section className="border border-steel bg-carbon p-4">
          <div className="text-[12px] text-fog">{t("cms.customer.profile")}</div>
          <p className="mt-1 font-mono text-[13px]">{customer.email}</p>
          <p className="mt-0.5 font-mono text-[13px] text-fog">{customer.phone || "–"}</p>
        </section>
        <section className="border border-steel bg-carbon p-4">
          <div className="text-[12px] text-fog">{t("cms.customer.balance")}</div>
          <p data-testid="cms-customer-balance" className="t-num-xl mt-1 text-volt">
            {formatMoney(BigInt(customer.balance), locale)}
          </p>
        </section>
        <section className="border border-steel bg-carbon p-4">
          <div className="text-[12px] text-fog">{t("cms.customer.points")}</div>
          <p className="t-num-xl mt-1">{formatInteger(customer.pointBalance, locale)}</p>
        </section>
      </div>

      {canRequestAdjust ? (
        <section className="mt-5 border border-steel bg-carbon p-5">
          <h2 className="t-h3 mb-3">{t("cms.customer.adjustTitle")}</h2>
          <form
            action={adjAction}
            data-testid="cms-wallet-adjust-form"
            className="grid gap-3 min-[721px]:grid-cols-[200px_1fr_auto] min-[721px]:items-end"
          >
            <div>
              <label htmlFor="adj-amount" className="mb-1 block text-[12px] text-fog">
                {t("cms.customer.adjustAmount")}
              </label>
              <input
                id="adj-amount"
                data-testid="cms-adjust-amount"
                name="amount"
                type="text"
                inputMode="numeric"
                required
                placeholder="50000 / -25000"
                className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
              />
            </div>
            <div>
              <label htmlFor="adj-reason" className="mb-1 block text-[12px] text-fog">
                {t("cms.customer.adjustReason")}
              </label>
              <input
                id="adj-reason"
                data-testid="cms-adjust-reason"
                name="reason"
                type="text"
                required
                maxLength={300}
                className="h-10 w-full border border-steel bg-graphite px-3 text-[14px] text-bone"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              data-testid="cms-adjust-submit"
              loading={adjPending}
              loadingLabel={t("cms.form.saving")}
            >
              {t("cms.customer.adjustSubmit")}
            </Button>
          </form>
          {adjState.status === "saved" ? (
            <p className="mt-2 text-[13px] text-volt">{t("cms.customer.adjustRequested")}</p>
          ) : adjState.status === "error" ? (
            <p className="mt-2 text-[13px] text-peach">{t("cms.order.actions.actionFailed")}</p>
          ) : null}
        </section>
      ) : null}

      <div className="mt-5 grid gap-5 min-[961px]:grid-cols-2">
        <section className="border border-steel bg-carbon p-5">
          <h2 className="t-h3 mb-3">{t("cms.customer.walletHistory")}</h2>
          {customer.walletEntries.length === 0 ? (
            <p className="text-[13px] text-fog">–</p>
          ) : (
            <ul className="divide-y divide-steel text-[13px]">
              {customer.walletEntries.map((e) => {
                const amt = BigInt(e.amount);
                return (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                    <div>
                      <span className="font-mono text-[12px] text-fog">{e.type}</span> ·{" "}
                      <span>{e.note || "–"}</span>
                      <div className="text-[11px] text-fog">
                        {formatDateTimeWib(new Date(e.createdAt))}
                      </div>
                    </div>
                    <span className={amt >= 0n ? "num text-volt" : "num text-peach"}>
                      {amt >= 0n ? "+" : "-"}
                      {formatMoney(amt >= 0n ? amt : -amt, locale)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="border border-steel bg-carbon p-5">
          <h2 className="t-h3 mb-3">{t("cms.customer.recentOrders")}</h2>
          {customer.orders.length === 0 ? (
            <p className="text-[13px] text-fog">–</p>
          ) : (
            <ul className="divide-y divide-steel text-[13px]">
              {customer.orders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <Link
                      href={localePath(locale, `/cms/orders/${o.id}`)}
                      className="font-mono text-bone hover:text-volt"
                    >
                      {o.invoice}
                    </Link>
                    <div className="text-[11px] text-fog">
                      {formatDateTimeWib(new Date(o.createdAt))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <CodeLabel domain="orderStatus" code={o.status} locale={locale} />
                    <span className="num">{formatMoney(BigInt(o.total), locale)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {customer.adjustRequests.length > 0 ? (
        <section className="mt-5 border border-steel bg-carbon p-5">
          <h2 className="t-h3 mb-3">{t("cms.items.walletAdjustments")}</h2>
          <ul className="divide-y divide-steel text-[13px]">
            {customer.adjustRequests.map((r) => {
              const amt = BigInt(r.amount);
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <span className="font-medium">{r.reason}</span>
                    <div className="text-[12px] text-fog">
                      {r.requestedByName} · {formatDateTimeWib(new Date(r.createdAt))}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={amt >= 0n ? "num text-volt" : "num text-peach"}>
                      {amt >= 0n ? "+" : "-"}
                      {formatMoney(amt >= 0n ? amt : -amt, locale)}
                    </span>
                    <Tag tone={r.status === "APPROVED" ? "volt" : "fog"}>{r.status}</Tag>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {history ? <aside className="mt-6 border border-steel bg-carbon p-5">{history}</aside> : null}
    </div>
  );
}
