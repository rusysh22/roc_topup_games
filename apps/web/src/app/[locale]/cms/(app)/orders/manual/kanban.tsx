"use client";

import { CheckCircle2, Clock, ExternalLink, Upload } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";

import { fileCls, inputCls } from "@/components/cms/control";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { LabeledField } from "@/components/cms/page";
import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeWib } from "@/lib/format";
import { localePath } from "@/lib/routes";

export type KanbanTask = {
  id: string;
  orderId: string;
  invoice: string;
  status: "WAITING" | "IN_PROGRESS" | "ON_HOLD" | "DONE" | "FAILED";
  notes: string;
  proofKey: string | null;
  proofUrl: string | null;
  slaDueAt: string;
  isOverdue: boolean;
  isWarning: boolean;
  queuePosition: number | null;
  assigneeName: string;
  gameName: string;
  skuName: string;
  qty: number;
  accountSummary: string;
  nickname: string;
};

/** Garis atas kolom sewarna status (D-044) — sama dengan label status di tabel. */
const COLUMN_TONE: Record<KanbanTask["status"], string> = {
  WAITING: "border-t-warning",
  IN_PROGRESS: "border-t-info",
  ON_HOLD: "border-t-pink",
  DONE: "border-t-success",
  FAILED: "border-t-peach",
};

const COLUMNS: readonly KanbanTask["status"][] = [
  "WAITING",
  "IN_PROGRESS",
  "ON_HOLD",
  "DONE",
  "FAILED",
];

export function ManualKanban({
  locale,
  tasks,
  canRetry,
  canMarkSuccess,
  onMove,
}: {
  locale: Locale;
  tasks: KanbanTask[];
  canRetry: boolean;
  canMarkSuccess: boolean;
  onMove: (state: FormState, fd: FormData) => Promise<FormState>;
}) {
  const t = createTranslator(locale);
  const [completingTask, setCompletingTask] = useState<KanbanTask | null>(null);
  const [state, formAction, pending] = useActionState(onMove, INITIAL_FORM_STATE);

  return (
    <div className="mt-5 space-y-5">
      {state.status === "error" ? (
        <div
          role="alert"
          data-testid="kanban-error"
          className="border border-peach bg-carbon px-4 py-2.5 text-[13px] text-peach"
        >
          {state.errors.proof
            ? t("cms.order.actions.proofRequiredError")
            : state.errors._form === "paymentIncomplete"
              ? t("cms.order.actions.paymentIncomplete")
              : t("cms.order.actions.actionFailed")}
        </div>
      ) : null}

      {/* Modal/Panel penyelesaian manual (wajib upload bukti) */}
      {completingTask ? (
        <form
          action={formAction}
          data-testid="kanban-complete-form"
          className="max-w-[720px] space-y-4 border border-volt bg-carbon p-5 max-[600px]:p-4"
        >
          <input type="hidden" name="taskId" value={completingTask.id} />
          <input type="hidden" name="toStatus" value="DONE" />
          {completingTask.proofKey ? (
            <input type="hidden" name="existingProofKey" value={completingTask.proofKey} />
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="t-micro text-volt">{t("cms.manual.completeTitle")}</span>
              <h2 className="font-mono text-[16px] font-semibold [overflow-wrap:anywhere]">
                {completingTask.invoice} · {completingTask.skuName}
              </h2>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setCompletingTask(null)}
            >
              {t("cms.form.discard")}
            </Button>
          </div>
          <LabeledField label={t("cms.order.actions.proofFile")} htmlFor="kanban-proof-input">
            <input
              id="kanban-proof-input"
              data-testid="kanban-proof-input"
              type="file"
              name="proof"
              accept="image/png,image/jpeg,image/webp"
              className={fileCls}
            />
          </LabeledField>
          <LabeledField label={t("cms.order.actions.notes")} htmlFor="kanban-notes-input">
            <input
              id="kanban-notes-input"
              type="text"
              name="notes"
              maxLength={300}
              defaultValue={completingTask.notes}
              className={inputCls(false, "h-11")}
            />
          </LabeledField>
          <Button
            type="submit"
            size="sm"
            loading={pending}
            loadingLabel={t("cms.form.saving")}
            data-testid="kanban-complete-submit"
          >
            <Upload size={14} aria-hidden="true" />
            {t("cms.order.actions.confirmManualSuccess")}
          </Button>
        </form>
      ) : null}

      {/* Papan 5 kolom Kanban (09 §2.4) */}
      <div className="cms-board">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((item) => item.status === col);
          return (
            <section
              key={col}
              data-testid={`kanban-col-${col}`}
              className={cx(
                "flex min-w-0 flex-col border border-t-2 border-steel bg-carbon",
                COLUMN_TONE[col],
              )}
            >
              <header className="flex items-center justify-between border-b border-steel px-3 py-2.5">
                <span className="text-[13px] font-semibold">{t(`cms.manual.columns.${col}`)}</span>
                <span className="num border border-steel bg-graphite px-1.5 py-0.5 text-[12px] text-fog">
                  {colTasks.length}
                </span>
              </header>
              <div className="flex-1 space-y-2.5 p-2.5">
                {colTasks.length === 0 ? (
                  <p className="py-4 text-center text-[12px] text-fog max-[700px]:py-1">
                    {t("cms.manual.empty")}
                  </p>
                ) : (
                  colTasks.map((task) => (
                    <article
                      key={task.id}
                      data-testid={`kanban-card-${task.invoice}`}
                      className="space-y-2 border border-steel bg-graphite p-3 text-[13px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          href={localePath(locale, `/cms/orders/${task.orderId}`)}
                          className="inline-flex items-center gap-1 font-mono text-[12px] font-semibold text-volt hover:underline"
                        >
                          <span>{task.invoice}</span>
                          <ExternalLink size={11} aria-hidden="true" />
                        </Link>
                        {task.queuePosition ? (
                          <span className="num text-[11px] text-fog">#{task.queuePosition}</span>
                        ) : null}
                      </div>

                      <div>
                        <div className="font-medium text-bone">{task.gameName}</div>
                        <div className="text-[12px] text-fog">
                          {task.skuName} × {task.qty}
                        </div>
                        {task.accountSummary ? (
                          <div className="mt-0.5 font-mono text-[12px] [overflow-wrap:anywhere] text-bone">
                            {task.nickname
                              ? `${task.nickname} · ${task.accountSummary}`
                              : task.accountSummary}
                          </div>
                        ) : null}
                      </div>

                      {/* SLA Badge: peach ketika < 24 jam atau lewat tenggat */}
                      <div
                        className={cx(
                          "flex items-center gap-1.5 border px-2 py-1 text-[11px]",
                          task.isOverdue || task.isWarning
                            ? "border-peach text-peach"
                            : "border-steel text-fog",
                        )}
                      >
                        <Clock size={12} aria-hidden="true" />
                        <span>
                          {task.isOverdue
                            ? t("cms.manual.overdue")
                            : formatDateTimeWib(new Date(task.slaDueAt))}
                        </span>
                      </div>

                      {task.proofUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={task.proofUrl}
                          alt={task.invoice}
                          className="h-20 w-full border border-steel object-cover"
                        />
                      ) : null}

                      {/* Aksi pindah status sesuai izin */}
                      {canRetry || canMarkSuccess ? (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {canRetry && col !== "IN_PROGRESS" && col !== "DONE" ? (
                            <form action={formAction}>
                              <input type="hidden" name="taskId" value={task.id} />
                              <input type="hidden" name="toStatus" value="IN_PROGRESS" />
                              <Button
                                type="submit"
                                size="sm"
                                variant="secondary"
                                disabled={pending}
                                data-testid={`kanban-take-${task.invoice}`}
                              >
                                {t("cms.manual.actions.take")}
                              </Button>
                            </form>
                          ) : null}
                          {canRetry && col === "IN_PROGRESS" ? (
                            <form action={formAction}>
                              <input type="hidden" name="taskId" value={task.id} />
                              <input type="hidden" name="toStatus" value="ON_HOLD" />
                              <Button
                                type="submit"
                                size="sm"
                                variant="secondary"
                                disabled={pending}
                              >
                                {t("cms.manual.actions.hold")}
                              </Button>
                            </form>
                          ) : null}
                          {canMarkSuccess && col !== "DONE" ? (
                            <Button
                              type="button"
                              size="sm"
                              data-testid={`kanban-done-${task.invoice}`}
                              onClick={() => setCompletingTask(task)}
                            >
                              <CheckCircle2 size={12} aria-hidden="true" />
                              {t("cms.manual.actions.done")}
                            </Button>
                          ) : null}
                        </div>
                      ) : null}
                    </article>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
