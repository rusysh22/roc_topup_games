"use client";

import { ArrowLeft, ArrowRight, Check, Download } from "lucide-react";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { INITIAL_FORM_STATE } from "@/components/cms/form-state";
import { Button, buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeWib, formatInteger, formatMoney } from "@/lib/format";
import { localePath } from "@/lib/routes";

import {
  markReconciliationReviewedAction,
  previewReconciliationAction,
  type SerializedReconResult,
} from "./actions";

export function ReconWizard({
  locale,
  initial,
}: {
  locale: Locale;
  initial: SerializedReconResult;
}) {
  const t = createTranslator(locale);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [data, setData] = useState<SerializedReconResult>(initial);
  const [date, setDate] = useState(initial.date);
  const [gatewayCsv, setGatewayCsv] = useState("");
  const [hideMatched, setHideMatched] = useState(true);
  const [previewPending, startPreview] = useTransition();
  const [reviewState, reviewAction, reviewPending] = useActionState(
    markReconciliationReviewedAction,
    INITIAL_FORM_STATE,
  );

  const steps = [
    t("cms.reconciliation.step1"),
    t("cms.reconciliation.step2"),
    t("cms.reconciliation.step3"),
  ];

  function handleRunComparison() {
    startPreview(async () => {
      const res = await previewReconciliationAction({ date, gatewayCsv });
      if (res.ok) {
        setData(res.data);
        setStep(1);
      }
    });
  }

  function handleCsvFile(file: File | null) {
    if (!file) return;
    file.text().then((txt) => setGatewayCsv(txt));
  }

  const visibleRows = hideMatched ? data.rows.filter((r) => r.category !== "MATCHED") : data.rows;

  const exportHref = `/api/cms/export/reconciliation?locale=${locale}&date=${encodeURIComponent(data.date)}`;

  return (
    <div className="space-y-5 px-6 py-5 max-[600px]:px-3">
      <div>
        <h1 className="t-h2">{t("cms.items.paymentReconciliation")}</h1>
        <p className="mt-1 text-[13.5px] text-fog">{t("cms.intro.paymentReconciliation")}</p>
      </div>

      {/* Indikator 3 langkah wizard */}
      <ol className="flex flex-wrap gap-2" aria-label={t("cms.items.paymentReconciliation")}>
        {steps.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? "step" : undefined}
            className={cx(
              "flex items-center gap-2 text-[14px] font-medium",
              i === step ? "text-bone" : "text-fog",
            )}
          >
            <button
              type="button"
              onClick={() => setStep(i as 0 | 1 | 2)}
              className="flex items-center gap-2 hover:text-bone"
            >
              <span
                className={cx(
                  "grid size-7 place-items-center border text-[13px] font-bold",
                  i === step
                    ? "border-volt bg-volt text-volt-ink"
                    : i < step
                      ? "border-volt text-volt"
                      : "border-steel",
                )}
              >
                {i < step ? <Check size={14} aria-hidden="true" /> : i + 1}
              </span>
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ol>

      {/* Langkah 1: Pilih tanggal & unggah/tempel CSV gateway */}
      {step === 0 ? (
        <section className="space-y-4 border border-steel bg-carbon p-5">
          <h2 className="t-h3">{t("cms.reconciliation.step1Title")}</h2>
          <div className="grid max-w-2xl gap-4">
            <div>
              <label htmlFor="recon-date" className="mb-1.5 block text-[13px] font-medium text-fog">
                {t("cms.reconciliation.dateLabel")}
              </label>
              <input
                id="recon-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-10 border border-steel bg-graphite px-3 text-[14px] text-bone"
              />
            </div>
            <div>
              <label htmlFor="recon-csv" className="mb-1.5 block text-[13px] font-medium text-fog">
                {t("cms.reconciliation.csvLabel")}
              </label>
              <p className="mb-2 text-[12px] text-fog">{t("cms.reconciliation.csvHint")}</p>
              <input
                type="file"
                accept=".csv,text/csv,text/plain"
                onChange={(e) => handleCsvFile(e.target.files?.[0] ?? null)}
                className="mb-2 block text-[12.5px] text-fog file:mr-3 file:border file:border-steel file:bg-graphite file:px-3 file:py-1.5 file:text-bone hover:file:border-volt"
              />
              <textarea
                id="recon-csv"
                rows={4}
                value={gatewayCsv}
                onChange={(e) => setGatewayCsv(e.target.value)}
                placeholder="GW-UNMATCHED-01,25000,PAID"
                className="w-full border border-steel bg-graphite p-3 font-mono text-[12.5px] text-bone"
              />
            </div>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button type="button" onClick={handleRunComparison} loading={previewPending}>
              {t("cms.reconciliation.runCompare")}
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </section>
      ) : null}

      {/* Langkah 2: Perbandingan 3 kolom + toggle baris cocok */}
      {step === 1 ? (
        <section className="min-w-0 space-y-4 border border-steel bg-carbon p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="t-h3">
                {t("cms.reconciliation.step2Title")} —{" "}
                <span className="font-mono">{data.date}</span>
              </h2>
              <p className="mt-1 text-[13px] text-fog">
                {t("cms.reconciliation.summaryLine", {
                  matched: data.summary.matchedCount,
                  mismatch: data.summary.mismatchCount,
                })}
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 border border-steel bg-graphite px-3 py-1.5 text-[13px]">
              <input
                type="checkbox"
                checked={hideMatched}
                onChange={(e) => setHideMatched(e.target.checked)}
                className="size-4 accent-volt"
              />
              <span>{t("cms.reconciliation.hideMatched")}</span>
            </label>
          </div>

          {visibleRows.length === 0 ? (
            <p className="border border-steel bg-graphite p-4 text-[13px] text-volt">
              {t("cms.reconciliation.noMismatch")}
            </p>
          ) : (
            <div className="overflow-x-auto" tabIndex={0}>
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-steel text-fog">
                  <tr>
                    <th className="py-2 pr-3 font-medium">{t("cms.reconciliation.colCategory")}</th>
                    <th className="py-2 pr-3 font-medium">{t("cms.reconciliation.colGateway")}</th>
                    <th className="py-2 pr-3 font-medium">{t("cms.reconciliation.colOrder")}</th>
                    <th className="py-2 font-medium">{t("cms.reconciliation.colSupplier")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-steel">
                  {visibleRows.map((r) => (
                    <tr key={r.key} className="hover:bg-graphite">
                      <td className="py-2.5 pr-3 align-top">
                        <CodeLabel domain="reconCategory" code={r.category} locale={locale} />
                      </td>
                      <td className="py-2.5 pr-3 align-top">
                        <p className="font-mono text-[12px]">{r.gatewayRef}</p>
                        <p className="text-[12px] text-fog">
                          {r.gatewayStatus} ·{" "}
                          {r.gatewayAmount !== null
                            ? formatMoney(BigInt(r.gatewayAmount), locale)
                            : "—"}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 align-top">
                        {r.orderId ? (
                          <Link
                            href={localePath(locale, `/cms/orders/${r.orderId}`)}
                            className="font-mono text-volt hover:underline"
                          >
                            {r.invoice}
                          </Link>
                        ) : (
                          <span className="font-mono text-peach">{r.invoice}</span>
                        )}
                        <p className="text-[12px] text-fog">
                          {r.orderStatus} ·{" "}
                          {r.orderTotal !== null ? formatMoney(BigInt(r.orderTotal), locale) : "—"}
                        </p>
                      </td>
                      <td className="py-2.5 align-top">
                        <p className="font-mono text-[12px]">{r.supplierRef}</p>
                        <p className="text-[12px] text-fog">{r.supplierStatus}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setStep(0)}>
              <ArrowLeft size={15} aria-hidden="true" />
              {t("cms.wizard.back")}
            </Button>
            <Button type="button" onClick={() => setStep(2)}>
              {t("cms.wizard.next")}
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </section>
      ) : null}

      {/* Langkah 3: Ringkasan, Ekspor CSV & Tandai Ditinjau */}
      {step === 2 ? (
        <section className="space-y-4 border border-steel bg-carbon p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="t-h3">
              {t("cms.reconciliation.step3Title")} — <span className="font-mono">{data.date}</span>
            </h2>
            <a href={exportHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              <Download size={14} aria-hidden="true" />
              {t("cms.list.exportCsv")}
            </a>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-steel bg-graphite p-3">
              <p className="text-[12px] text-fog">{t("cms.reconciliation.statGateway")}</p>
              <p className="t-num-lg num mt-1">
                {formatInteger(data.summary.gatewayTotalCount, locale)}
              </p>
            </div>
            <div className="border border-steel bg-graphite p-3">
              <p className="text-[12px] text-fog">{t("cms.reconciliation.statOrders")}</p>
              <p className="t-num-lg num mt-1">
                {formatInteger(data.summary.orderPaidCount, locale)}
              </p>
            </div>
            <div className="border border-steel bg-graphite p-3">
              <p className="text-[12px] text-fog">{t("cms.reconciliation.statMatched")}</p>
              <p className="t-num-lg num mt-1 text-volt">
                {formatInteger(data.summary.matchedCount, locale)}
              </p>
            </div>
            <div className="border border-steel bg-graphite p-3">
              <p className="text-[12px] text-fog">{t("cms.reconciliation.statMismatch")}</p>
              <p
                className={cx(
                  "t-num-lg num mt-1",
                  data.summary.mismatchCount > 0 ? "text-peach" : "text-volt",
                )}
              >
                {formatInteger(data.summary.mismatchCount, locale)}
              </p>
            </div>
          </div>

          {data.lastRun ? (
            <div className="border border-volt/40 bg-graphite p-3 text-[13px]">
              <p className="font-semibold text-volt">{t("cms.reconciliation.lastReviewed")}</p>
              <p className="mt-1 text-fog">
                {data.lastRun.reviewedByName} ·{" "}
                {formatDateTimeWib(new Date(data.lastRun.reviewedAt))}
                {data.lastRun.notes ? ` — "${data.lastRun.notes}"` : ""}
              </p>
            </div>
          ) : null}

          <form action={reviewAction} className="max-w-xl space-y-3 pt-2">
            <input type="hidden" name="date" value={data.date} />
            <input type="hidden" name="gatewayTotalCount" value={data.summary.gatewayTotalCount} />
            <input type="hidden" name="orderPaidCount" value={data.summary.orderPaidCount} />
            <input
              type="hidden"
              name="supplierSuccessCount"
              value={data.summary.supplierSuccessCount}
            />
            <input type="hidden" name="matchedCount" value={data.summary.matchedCount} />
            <input type="hidden" name="mismatchCount" value={data.summary.mismatchCount} />

            <div>
              <label htmlFor="recon-notes" className="mb-1 block text-[13px] font-medium text-fog">
                {t("cms.reconciliation.notesLabel")}
              </label>
              <textarea
                id="recon-notes"
                name="notes"
                rows={3}
                defaultValue={data.lastRun?.notes ?? ""}
                placeholder={t("cms.reconciliation.notesPlaceholder")}
                className="w-full border border-steel bg-graphite p-3 text-[13.5px] text-bone"
              />
            </div>

            {reviewState.status === "saved" ? (
              <p className="text-[13px] text-volt">{t("cms.reconciliation.reviewedSaved")}</p>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                <ArrowLeft size={15} aria-hidden="true" />
                {t("cms.wizard.back")}
              </Button>
              <Button type="submit" loading={reviewPending}>
                <Check size={15} aria-hidden="true" />
                {t("cms.reconciliation.markReviewed")}
              </Button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
