"use client";

import { Star } from "lucide-react";
import type { Route } from "next";
import type { ReactNode } from "react";

import { CodeLabel } from "@/components/cms/code-label";
import { TextArea, Toggle } from "@/components/cms/fields";
import { FormPage, FormSection } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

export type ReviewValues = {
  id: string;
  authorMask: string;
  rating: number;
  comment: string;
  hidden: boolean;
  reply: string;
  game: { nameId: string };
  order: { invoice: string };
};

export function ReviewForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
}: {
  locale: Locale;
  values: ReviewValues;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
}) {
  const t = createTranslator(locale);

  return (
    <FormPage
      locale={locale}
      isNew={false}
      title={`${values.order.invoice} — ${values.authorMask}`}
      badge={
        <CodeLabel domain="reviewHidden" code={values.hidden ? "yes" : "no"} locale={locale} />
      }
      backHref={backHref}
      pager={pager}
      action={action}
      history={history}
    >
      <div className="mt-4 border border-steel bg-graphite p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-fog">
          <span>
            {values.game.nameId} · <b className="font-mono text-bone">{values.order.invoice}</b>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-bone">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={15}
                className={star <= values.rating ? "fill-volt text-volt" : "text-steel"}
                aria-hidden="true"
              />
            ))}
            <span className="ml-1">{values.rating}/5</span>
          </span>
        </div>
        <p className="mt-3 text-[14px] text-bone">{values.comment || "—"}</p>
      </div>

      <FormSection title={t("cms.items.reviewsList")} columns={1}>
        <Toggle field="review.hidden" name="hidden" defaultChecked={values.hidden} />
        <TextArea field="review.reply" name="reply" maxLength={500} defaultValue={values.reply} />
      </FormSection>
    </FormPage>
  );
}
