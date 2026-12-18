"use client";

import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { fieldLabel } from "@/i18n/fields";
import { cx } from "@/lib/cx";
import { formatDateTimeWib, formatMoney } from "@/lib/format";

export type OrderDetailData = {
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
  lines: {
    id: string;
    gameName: string;
    skuName: string;
    skuCode: string;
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
};

const STEPS = ["AWAITING_PAYMENT", "PAID", "PROCESSING", "SUCCESS"] as const;

export function OrderDetail({
  locale,
  order,
  backHref,
  pager,
}: {
  locale: Locale;
  order: OrderDetailData;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
}) {
  const t = createTranslator(locale);
  const [tab, setTab] = useState<"summary" | "payments" | "timeline">("summary");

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

      {/* Status bar gaya Odoo */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {STEPS.map((st) => (
          <div
            key={st}
            className={cx(
              "border px-3 py-1.5 text-[12px] font-semibold",
              order.status === st ? "border-volt bg-volt-tint text-volt" : "border-steel text-fog",
            )}
          >
            <CodeLabel domain="orderStatus" code={st} locale={locale} />
          </div>
        ))}
        {!STEPS.includes(order.status as (typeof STEPS)[number]) ? (
          <div className="border border-peach px-3 py-1.5 text-[12px] font-semibold">
            <CodeLabel domain="orderStatus" code={order.status} locale={locale} />
          </div>
        ) : null}
        <span className="ml-auto text-[12px] text-fog">{t("cms.order.batch06Note")}</span>
      </div>

      {/* Tabs */}
      <div role="tablist" className="mt-5 flex border-b border-steel">
        {(
          [
            ["summary", t("cms.order.tabs.summary")],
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
              "h-10 border-b-2 px-4 text-[14px] font-medium transition-colors",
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
                        <div className="font-mono text-[12px] text-fog">{l.skuCode}</div>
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
    </div>
  );
}
