"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

import { inputCls } from "./control";
import type { FormState } from "./form-state";

/**
 * Setujui / Tolak dengan catatan, langsung di baris antrean (penyesuaian saldo, reseller).
 * Izin dan status tetap diperiksa ulang di server.
 */
export function ReviewDecision({
  id,
  prefix,
  locale,
  hint,
  onDecide,
}: {
  id: string;
  /** Awalan `data-testid`, mis. "adjust". */
  prefix: string;
  locale: Locale;
  hint?: string;
  onDecide: (decision: "APPROVED" | "REJECTED", fd: FormData) => Promise<FormState>;
}) {
  const t = createTranslator(locale);
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(decision: "APPROVED" | "REJECTED") {
    setFailed(false);
    const fd = new FormData();
    fd.set("reviewNote", note);
    startTransition(async () => {
      const res = await onDecide(decision, fd);
      if (res.status === "error") setFailed(true);
    });
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label={t("cms.customer.reviewNotePlaceholder")}
          placeholder={t("cms.customer.reviewNotePlaceholder")}
          className={inputCls(false, "h-9 min-w-[150px] flex-1")}
        />
        <Button
          type="button"
          size="sm"
          data-testid={`${prefix}-approve-${id}`}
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
          data-testid={`${prefix}-reject-${id}`}
          disabled={pending}
          onClick={() => submit("REJECTED")}
        >
          {t("cms.customer.reject")}
        </Button>
      </div>
      {hint ? <p className="text-[12px] text-fog">{hint}</p> : null}
      {failed ? (
        <p role="alert" className="text-[12px] text-peach">
          {t("cms.order.actions.actionFailed")}
        </p>
      ) : null}
    </div>
  );
}
