"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import type { FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
import { Tag } from "@/components/ui/tag";
import { createTranslator, type Locale } from "@/i18n";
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

function ResellerDecision({ row, locale }: { row: ResellerAppRow; locale: Locale }) {
  const t = createTranslator(locale);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (row.status !== "PENDING") {
    return (
      <div className="text-[12px] text-fog">
        {row.reviewedByName || "–"}
        {row.reviewNote ? ` · ${row.reviewNote}` : ""}
      </div>
    );
  }

  function submit(decision: "APPROVED" | "REJECTED") {
    setErr(null);
    const fd = new FormData();
    fd.set("reviewNote", note);
    startTransition(async () => {
      const res: FormState = await reviewResellerAction(
        row.id,
        decision,
        locale,
        { status: "idle", errors: {} },
        fd,
      );
      if (res.status === "error") setErr(res.errors._form ?? "failed");
    });
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("cms.customer.reviewNotePlaceholder")}
          className="h-8 w-36 border border-steel bg-graphite px-2 text-[12px] text-bone"
        />
        <Button
          type="button"
          size="sm"
          data-testid={`reseller-approve-${row.id}`}
          disabled={pending}
          loading={pending}
          loadingLabel={t("cms.form.saving")}
          onClick={() => submit("APPROVED")}
        >
          {t("cms.customer.approve")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="danger"
          data-testid={`reseller-reject-${row.id}`}
          disabled={pending}
          loading={pending}
          loadingLabel={t("cms.form.saving")}
          onClick={() => submit("REJECTED")}
        >
          {t("cms.customer.reject")}
        </Button>
      </div>
      {err ? <p className="text-[12px] text-peach">{err}</p> : null}
    </div>
  );
}

export function ResellerReviewTable({ locale, rows }: { locale: Locale; rows: ResellerAppRow[] }) {
  const t = createTranslator(locale);

  return (
    <div className="px-6 py-5 max-[600px]:px-3">
      <div className="mb-4">
        <h1 className="t-h2">{t("cms.items.resellerApps")}</h1>
        <p className="mt-1 text-[13.5px] text-fog">{t("cms.intro.resellerApps")}</p>
      </div>

      {rows.length === 0 ? (
        <div className="border border-steel bg-carbon p-6 text-[14px] text-fog">
          {t("cms.list.emptyTitle")}
        </div>
      ) : (
        <div className="overflow-x-auto border border-steel bg-carbon">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-steel text-left text-fog">
                <th className="px-4 py-3">{t("cms.customer.colUser")}</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">{t("cms.customer.fee")}</th>
                <th className="px-4 py-3">{t("cms.customer.note")}</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">{t("cms.customer.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  data-testid={`reseller-row-${r.id}`}
                  className="border-b border-steel last:border-b-0"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={localePath(locale, `/cms/customers/${r.userId}`)}
                      className="font-medium hover:text-volt"
                    >
                      {r.userName || r.userEmail}
                    </Link>
                    <div className="font-mono text-[11px] text-fog">
                      {r.userEmail} · {r.userTier}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[12px]">
                    {r.mode}
                    {r.invoice ? <div className="text-fog">{r.invoice}</div> : null}
                  </td>
                  <td className="num px-4 py-3 text-right">
                    {BigInt(r.feeAmount) > 0n ? formatMoney(BigInt(r.feeAmount), locale) : "–"}
                  </td>
                  <td className="px-4 py-3 text-fog">
                    <div>{r.note || "–"}</div>
                    <div className="text-[11px]">{formatDateTimeWib(new Date(r.createdAt))}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Tag tone={r.status === "APPROVED" ? "volt" : "fog"}>{r.status}</Tag>
                  </td>
                  <td className="px-4 py-3">
                    <ResellerDecision row={r} locale={locale} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
