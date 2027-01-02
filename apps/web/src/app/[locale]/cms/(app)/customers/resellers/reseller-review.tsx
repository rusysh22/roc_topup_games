"use client";

import Link from "next/link";

import { CodeLabel } from "@/components/cms/code-label";
import { DataTable } from "@/components/cms/data-table";
import { INITIAL_FORM_STATE } from "@/components/cms/form-state";
import { CmsPage, PageHeader } from "@/components/cms/page";
import { ReviewDecision } from "@/components/cms/review-decision";
import { createTranslator, type Locale } from "@/i18n";
import { codeLabel } from "@/i18n/codes";
import { formatDateTimeWib, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";

import { reviewResellerAction } from "./actions";

export type ResellerAppRow = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userTier: string;
  mode: "FEE" | "MANUAL";
  feeAmount: string;
  status: "PENDING" | "AWAITING_PAYMENT" | "APPROVED" | "REJECTED";
  invoice: string | null;
  note: string;
  reviewNote: string;
  reviewedByName: string;
  createdAt: string;
};

export function ResellerReviewTable({ locale, rows }: { locale: Locale; rows: ResellerAppRow[] }) {
  const t = createTranslator(locale);

  return (
    <CmsPage className="space-y-4">
      <PageHeader title={t("cms.items.resellerApps")} intro={t("cms.intro.resellerApps")} />
      <DataTable
        label={t("cms.items.resellerApps")}
        rows={rows}
        rowKey={(r) => r.id}
        rowProps={(r) => ({ "data-testid": `reseller-row-${r.id}` })}
        empty={t("cms.list.emptyTitle")}
        columns={[
          {
            key: "user",
            label: t("cms.customer.colUser"),
            cell: (r) => (
              <>
                <Link
                  href={localePath(locale, `/cms/customers/${r.userId}`)}
                  className="font-semibold hover:text-volt"
                >
                  {r.userName || r.userEmail}
                </Link>
                <div className="text-[12px] text-fog">
                  {r.userEmail} · {codeLabel("priceTier", r.userTier, locale)}
                </div>
              </>
            ),
          },
          {
            key: "mode",
            label: t("cms.customer.mode"),
            cell: (r) => (
              <>
                {codeLabel("resellerMode", r.mode, locale)}
                {r.invoice ? (
                  <div className="font-mono text-[12px] text-fog">{r.invoice}</div>
                ) : null}
              </>
            ),
          },
          {
            key: "fee",
            label: t("cms.customer.fee"),
            align: "right",
            cell: (r) =>
              BigInt(r.feeAmount) > 0n ? formatMoney(BigInt(r.feeAmount), locale) : "–",
          },
          {
            key: "note",
            label: t("cms.customer.note"),
            wrap: true,
            cell: (r) => (
              <>
                {r.note || "–"}
                <div className="num text-[12px] text-fog">
                  {formatDateTimeWib(new Date(r.createdAt))}
                </div>
              </>
            ),
          },
          {
            key: "status",
            label: t("cms.dashboard.colStatus"),
            cell: (r) => <CodeLabel domain="resellerAppStatus" code={r.status} locale={locale} />,
          },
          {
            key: "actions",
            label: t("cms.customer.actions"),
            block: true,
            cell: (r) =>
              r.status === "PENDING" ? (
                <ReviewDecision
                  id={r.id}
                  prefix="reseller"
                  locale={locale}
                  onDecide={(decision, fd) =>
                    reviewResellerAction(r.id, decision, locale, INITIAL_FORM_STATE, fd)
                  }
                />
              ) : (
                <span className="text-[13px] text-fog">
                  {[r.reviewedByName || "–", r.reviewNote].filter(Boolean).join(" · ")}
                </span>
              ),
          },
        ]}
      />
    </CmsPage>
  );
}
