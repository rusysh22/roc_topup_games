"use client";

import Link from "next/link";

import { CodeLabel } from "@/components/cms/code-label";
import { DataTable } from "@/components/cms/data-table";
import { INITIAL_FORM_STATE } from "@/components/cms/form-state";
import { CmsPage, PageHeader, SignedMoney } from "@/components/cms/page";
import { ReviewDecision } from "@/components/cms/review-decision";
import { createTranslator, type Locale } from "@/i18n";
import { formatDateTimeWib } from "@/lib/format";
import { localePath } from "@/lib/routes";

import { reviewAdjustmentAction } from "./actions";

export type AdjustmentRow = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedById: string;
  requestedByName: string;
  reviewedByName: string;
  reviewNote: string;
  createdAt: string;
};

export function AdjustmentsTable({
  locale,
  rows,
  actorId,
  canApprove,
}: {
  locale: Locale;
  rows: AdjustmentRow[];
  actorId: string;
  canApprove: boolean;
}) {
  const t = createTranslator(locale);

  return (
    <CmsPage className="space-y-4">
      <PageHeader
        title={t("cms.items.walletAdjustments")}
        intro={t("cms.intro.walletAdjustments")}
      />
      <DataTable
        label={t("cms.items.walletAdjustments")}
        rows={rows}
        rowKey={(r) => r.id}
        rowProps={(r) => ({ "data-testid": `adjust-row-${r.id}` })}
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
                {r.userName ? <div className="text-[12px] text-fog">{r.userEmail}</div> : null}
              </>
            ),
          },
          {
            key: "amount",
            label: t("cms.customer.adjustAmount"),
            align: "right",
            cell: (r) => <SignedMoney amount={BigInt(r.amount)} locale={locale} />,
          },
          {
            key: "reason",
            label: t("cms.customer.adjustReason"),
            wrap: true,
            cell: (r) => r.reason,
          },
          {
            key: "requester",
            label: t("cms.customer.requester"),
            cell: (r) => (
              <>
                {r.requestedByName}
                <div className="num text-[12px] text-fog">
                  {formatDateTimeWib(new Date(r.createdAt))}
                </div>
              </>
            ),
          },
          {
            key: "status",
            label: t("cms.dashboard.colStatus"),
            cell: (r) => <CodeLabel domain="walletAdjustStatus" code={r.status} locale={locale} />,
          },
          {
            key: "actions",
            label: t("cms.customer.actions"),
            block: true,
            cell: (r) =>
              r.status !== "PENDING" ? (
                <span className="text-[13px] text-fog">
                  {[r.reviewedByName || "–", r.reviewNote].filter(Boolean).join(" · ")}
                </span>
              ) : canApprove ? (
                <ReviewDecision
                  id={r.id}
                  prefix="adjust"
                  locale={locale}
                  hint={r.requestedById === actorId ? t("cms.customer.selfApproveHint") : undefined}
                  onDecide={(decision, fd) =>
                    reviewAdjustmentAction(r.id, decision, locale, INITIAL_FORM_STATE, fd)
                  }
                />
              ) : (
                <span className="text-[13px] text-fog">{t("cms.customer.awaitingOwner")}</span>
              ),
          },
        ]}
      />
    </CmsPage>
  );
}
