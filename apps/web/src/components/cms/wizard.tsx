"use client";

import type { Route } from "next";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";

import { errorText, FormContextProvider } from "./form-page";
import { INITIAL_FORM_STATE, type FormState } from "./form-state";
import { BackLink, PAGE_CLS } from "./page";

/**
 * Wizard — 09 §2.3. Langkah bernomor persegi, Kembali/Lanjut, ringkasan sebelum konfirmasi.
 * Semua langkah satu `<form>` (panel tak aktif disembunyikan, field tetap terkirim).
 * Validasi tetap di server; bila ada error, wizard melompat ke langkah field pertama
 * yang salah. Panel langkah memakai `<FormTab id>` dari form-page.
 */
export function Wizard({
  locale,
  title,
  steps,
  backHref,
  action,
  summary,
  children,
}: {
  locale: Locale;
  title: string;
  steps: readonly { id: string; label: string }[];
  backHref: Route;
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  /** Isi langkah terakhir, dibangun dari isian form saat ini. */
  summary: (data: FormData) => ReactNode;
  children: ReactNode;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(action, INITIAL_FORM_STATE);
  const [index, setIndex] = useState(0);
  const [snapshot, setSnapshot] = useState<FormData | null>(null);
  const last = index === steps.length - 1;

  useEffect(() => {
    if (state.status !== "error" || !state.at) return;
    const form = formRef.current;
    const invalid = form?.querySelector<HTMLElement>("[aria-invalid='true']");
    const tab = invalid?.closest<HTMLElement>("[data-tab]")?.dataset.tab;
    const target = steps.findIndex((s) => s.id === tab);
    if (target >= 0) setIndex(target);
    requestAnimationFrame(() => invalid?.focus());
    if (state.errors._form)
      toast({ tone: "error", title: errorText(locale, state.errors._form) ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat hasil baru datang
  }, [state.at]);

  function go(next: number) {
    if (next === steps.length - 1 && formRef.current) setSnapshot(new FormData(formRef.current));
    setIndex(next);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("h2")?.focus());
  }

  const errors = state.status === "error" ? state.errors : {};

  return (
    <main className={cx(PAGE_CLS, "max-[600px]:pb-24")}>
      <BackLink href={backHref}>{t("cms.form.back")}</BackLink>
      <h1 className="t-h1 mt-1">{title}</h1>

      <ol className="cms-scroll-x mt-4 flex max-w-[960px] gap-2" aria-label={title}>
        {steps.map((s, i) => (
          <li
            key={s.id}
            aria-current={i === index ? "step" : undefined}
            className={cx(
              "flex shrink-0 items-center gap-2 text-[14px] font-medium whitespace-nowrap",
              i === index ? "text-bone" : "text-fog",
            )}
          >
            <span
              className={cx(
                "grid size-7 place-items-center border text-[13px] font-bold",
                i === index
                  ? "border-volt bg-volt text-volt-ink"
                  : i < index
                    ? "border-volt text-volt"
                    : "border-steel",
              )}
            >
              {i + 1}
            </span>
            <span className={cx(i !== index && "max-[600px]:sr-only")}>{s.label}</span>
            {i < steps.length - 1 ? (
              <span aria-hidden="true" className="mx-1 h-px w-6 bg-steel" />
            ) : null}
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        {t("cms.wizard.step", { n: index + 1, total: steps.length })}
      </p>

      <form ref={formRef} action={formAction} noValidate className="max-w-[960px]">
        <FormContextProvider value={{ editing: true, errors, locale, activeTab: steps[index]!.id }}>
          {children}
          {last ? (
            <section className="mt-4 border border-steel bg-carbon p-5 max-[600px]:p-4">
              <h2 tabIndex={-1} className="t-h3 outline-none">
                {t("cms.wizard.summary")}
              </h2>
              <p className="mt-1 text-[13px] text-fog">{t("cms.wizard.summaryIntro")}</p>
              <div className="mt-4">{snapshot ? summary(snapshot) : null}</div>
            </section>
          ) : null}
        </FormContextProvider>

        <div className="mt-5 flex items-center gap-2 max-[600px]:fixed max-[600px]:inset-x-0 max-[600px]:bottom-0 max-[600px]:z-30 max-[600px]:border-t max-[600px]:border-steel max-[600px]:bg-carbon max-[600px]:px-3 max-[600px]:py-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={index === 0 || pending}
            onClick={() => go(index - 1)}
          >
            {t("cms.wizard.back")}
          </Button>
          <span className="ml-auto" />
          {last ? (
            // `key` berbeda: tombol Lanjut & Buat harus elemen DOM terpisah. Bila React memakai
            // ulang elemen yang sama, klik "Lanjut" terakhir ikut men-submit form (ringkasan terlewat).
            <Button
              key="submit"
              type="submit"
              size="sm"
              loading={pending}
              loadingLabel={t("cms.form.saving")}
            >
              {t("cms.wizard.confirm")}
            </Button>
          ) : (
            <Button key="next" type="button" size="sm" onClick={() => go(index + 1)}>
              {t("cms.wizard.next")}
            </Button>
          )}
        </div>
      </form>
    </main>
  );
}
