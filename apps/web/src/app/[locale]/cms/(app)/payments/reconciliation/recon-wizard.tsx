"use client";

import { ArrowLeft, ArrowRight, Check, Download } from "lucide-react";
import Link from "next/link";
import { useActionState, useState, useTransition } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { fileCls, inputCls } from "@/components/cms/control";
import { DataTable } from "@/components/cms/data-table";
import { INITIAL_FORM_STATE } from "@/components/cms/form-state";
import {
  CmsPage,
  LabeledField,
  PageHeader,
  Panel,
  StatGrid,
  StatTile,
} from "@/components/cms/page";
import { Button, buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { codeLabel } from "@/i18n/codes";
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
    <CmsPage className="space-y-4">
      <PageHeader
        title={t("cms.items.paymentReconciliation")}
        intro={t("cms.intro.paymentReconciliation")}
      />

      {/* Indikator 3 langkah wizard */}
      <ol className="cms-scroll-x flex gap-5" aria-label={t("cms.items.paymentReconciliation")}>
        {steps.map((label, i) => (
          <li
            key={label}
            aria-current={i === step ? "step" : undefined}
            className={cx(
              "flex shrink-0 items-center gap-2 text-[14px] font-medium whitespace-nowrap",
              i === step ? "text-bone" : "text-fog",
            )}
          >
            <button
              type="button"
              onClick={() => setStep(i as 0 | 1 | 2)}
              className="flex min-h-10 items-center gap-2 hover:text-bone"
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
              <span className={cx(i !== step && "max-[600px]:sr-only")}>{label}</span>
            </button>
          </li>
        ))}
      </ol>

      {/* Langkah 1: Pilih tanggal & unggah/tempel CSV gateway */}
      {step === 0 ? (
        <Panel title={t("cms.reconciliation.step1Title")} className="max-w-[960px]">
          <div className="space-y-5">
            <LabeledField
              label={t("cms.reconciliation.dateLabel")}
              htmlFor="recon-date"
              width="date"
            >
              <input
                id="recon-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputCls(false, "h-11")}
              />
            </LabeledField>
            <LabeledField
              label={t("cms.reconciliation.csvLabel")}
              htmlFor="recon-csv"
              help={t("cms.reconciliation.csvHint")}
            >
              <input
                type="file"
                accept=".csv,text/csv,text/plain"
                aria-label={t("cms.reconciliation.csvLabel")}
                onChange={(e) => handleCsvFile(e.target.files?.[0] ?? null)}
                className={cx(fileCls, "mb-3")}
              />
              <textarea
                id="recon-csv"
                rows={4}
                value={gatewayCsv}
                onChange={(e) => setGatewayCsv(e.target.value)}
                placeholder="GW-UNMATCHED-01,25000,PAID"
                className={inputCls(false, "py-2.5 font-mono leading-6")}
              />
            </LabeledField>
            <Button
              type="button"
              onClick={handleRunComparison}
              loading={previewPending}
              className="max-[600px]:w-full"
            >
              {t("cms.reconciliation.runCompare")}
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
          </div>
        </Panel>
      ) : null}

      {/* Langkah 2: Perbandingan 3 kolom + toggle baris cocok */}
      {step === 1 ? (
        <section className="min-w-0 space-y-4 border border-steel bg-carbon p-5 max-[600px]:p-4">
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

          <DataTable
            label={t("cms.reconciliation.step2Title")}
            rows={visibleRows}
            rowKey={(r) => r.key}
            empty={t("cms.reconciliation.noMismatch")}
            columns={[
              {
                key: "category",
                label: t("cms.reconciliation.colCategory"),
                cell: (r) => <CodeLabel domain="reconCategory" code={r.category} locale={locale} />,
              },
              {
                key: "gateway",
                label: t("cms.reconciliation.colGateway"),
                wrap: true,
                cell: (r) => (
                  <>
                    <p className="font-mono text-[12px]">{r.gatewayRef}</p>
                    <p className="text-[12px] text-fog">
                      {r.gatewayStatus} ·{" "}
                      {r.gatewayAmount !== null
                        ? formatMoney(BigInt(r.gatewayAmount), locale)
                        : "—"}
                    </p>
                  </>
                ),
              },
              {
                key: "order",
                label: t("cms.reconciliation.colOrder"),
                wrap: true,
                cell: (r) => (
                  <>
                    {r.orderId ? (
                      <Link
                        href={localePath(locale, `/cms/orders/${r.orderId}`)}
                        className="font-mono font-semibold hover:text-volt"
                      >
                        {r.invoice}
                      </Link>
                    ) : (
                      <span className="font-mono text-peach">{r.invoice}</span>
                    )}
                    <p className="text-[12px] text-fog">
                      {r.orderId ? codeLabel("orderStatus", r.orderStatus, locale) : r.orderStatus}{" "}
                      · {r.orderTotal !== null ? formatMoney(BigInt(r.orderTotal), locale) : "—"}
                    </p>
                  </>
                ),
              },
              {
                key: "supplier",
                label: t("cms.reconciliation.colSupplier"),
                wrap: true,
                cell: (r) => (
                  <>
                    <p className="font-mono text-[12px]">{r.supplierRef}</p>
                    <p className="text-[12px] text-fog">{r.supplierStatus}</p>
                  </>
                ),
              },
            ]}
          />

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
        <section className="space-y-4 border border-steel bg-carbon p-5 max-[600px]:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="t-h3">
              {t("cms.reconciliation.step3Title")} — <span className="font-mono">{data.date}</span>
            </h2>
            <a href={exportHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              <Download size={14} aria-hidden="true" />
              {t("cms.list.exportCsv")}
            </a>
          </div>

          <StatGrid>
            <StatTile
              as="h3"
              label={t("cms.reconciliation.statGateway")}
              value={formatInteger(data.summary.gatewayTotalCount, locale)}
            />
            <StatTile
              as="h3"
              label={t("cms.reconciliation.statOrders")}
              value={formatInteger(data.summary.orderPaidCount, locale)}
            />
            <StatTile
              as="h3"
              label={t("cms.reconciliation.statMatched")}
              value={formatInteger(data.summary.matchedCount, locale)}
              tone="volt"
            />
            <StatTile
              as="h3"
              label={t("cms.reconciliation.statMismatch")}
              value={formatInteger(data.summary.mismatchCount, locale)}
              tone={data.summary.mismatchCount > 0 ? "peach" : "volt"}
            />
          </StatGrid>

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

          <form action={reviewAction} className="max-w-[720px] space-y-4 pt-2">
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

            <LabeledField label={t("cms.reconciliation.notesLabel")} htmlFor="recon-notes">
              <textarea
                id="recon-notes"
                name="notes"
                rows={3}
                defaultValue={data.lastRun?.notes ?? ""}
                placeholder={t("cms.reconciliation.notesPlaceholder")}
                className={inputCls(false, "py-2.5 leading-6")}
              />
            </LabeledField>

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
    </CmsPage>
  );
}
