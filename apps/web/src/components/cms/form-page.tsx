"use client";

import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type MessageKey } from "@/i18n";
import type { CodeTone } from "@/i18n/codes";

import { CODE_FILL } from "./code-label";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";

import { INITIAL_FORM_STATE, type FormState } from "./form-state";
import { BackLink, PAGE_CLS } from "./page";

type FormCtx = {
  editing: boolean;
  errors: Record<string, string>;
  locale: Locale;
  activeTab: string;
};

const FormContext = createContext<FormCtx | null>(null);

export function useFormCtx(): FormCtx {
  const ctx = useContext(FormContext);
  if (!ctx) throw new Error("Field CMS harus berada di dalam <FormPage> atau <Wizard>");
  return ctx;
}

/** Penyedia konteks untuk Wizard (selalu mode edit). */
export function FormContextProvider({ value, children }: { value: FormCtx; children: ReactNode }) {
  return <FormContext.Provider value={value}>{children}</FormContext.Provider>;
}

/** Terjemahkan kode error (`required`) → teks `cms.errors.required`. */
export function errorText(locale: Locale, code: string | undefined): string | undefined {
  if (!code) return undefined;
  const t = createTranslator(locale);
  return t(`cms.errors.${code}` as MessageKey);
}

export type FormStep = { code: string; label: string; tone?: CodeTone };

/**
 * FormPage — 09 §2.2. Header (judul, status, aksi, pager ‹ n/N ›), status bar gaya Odoo,
 * tab section, mode baca → Edit → Simpan/Buang, peringatan perubahan belum disimpan,
 * chatter riwayat (dari audit log) di bawah, atau di kolom kanan pada layar sangat lebar.
 * Record baru langsung mode edit. Isi dibatasi 960px supaya baris mudah dibaca (D-072); di HP
 * tombol Edit/Simpan menempel di tepi bawah layar.
 *
 * `settings`: halaman pengaturan (satu data, tanpa daftar) — selalu bisa diisi, tanpa Buang.
 */
export function FormPage({
  locale,
  title,
  badge,
  steps,
  currentStep,
  backHref,
  pager,
  action,
  isNew = false,
  tabs = [],
  history,
  headerNote,
  stepsLabel,
  intro,
  settings = false,
  children,
}: {
  locale: Locale;
  title: string;
  badge?: ReactNode;
  intro?: string;
  settings?: boolean;
  steps?: readonly FormStep[];
  currentStep?: string;
  backHref?: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  isNew?: boolean;
  tabs?: readonly { id: string; label: string }[];
  history?: ReactNode;
  headerNote?: ReactNode;
  stepsLabel?: string;
  children: ReactNode;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(action, INITIAL_FORM_STATE);
  const [editing, setEditing] = useState(isNew || settings);
  const [dirty, setDirty] = useState(false);
  const [activeTab, setActiveTab] = useState(tabs[0]?.id ?? "");

  // Hasil simpan: sukses → toast + kembali ke mode baca; error → buka tab field pertama yang salah.
  const [seenAt, setSeenAt] = useState<number | undefined>(undefined);
  if (state.at !== seenAt) {
    setSeenAt(state.at);
    if (state.status === "saved") {
      setEditing(settings);
      setDirty(false);
    }
  }
  useEffect(() => {
    if (!state.at) return;
    if (state.status === "saved") {
      toast({ tone: "success", title: t("cms.form.saved") });
      return;
    }
    if (state.status === "error") {
      const form = formRef.current;
      const invalid = form?.querySelector<HTMLElement>("[aria-invalid='true']");
      const tab = invalid?.closest<HTMLElement>("[data-tab]")?.dataset.tab;
      if (tab) setActiveTab(tab);
      requestAnimationFrame(() => invalid?.focus());
      if (state.errors._form)
        toast({ tone: "error", title: errorText(locale, state.errors._form) ?? "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hanya saat hasil baru datang
  }, [state.at]);

  // Peringatan meninggalkan halaman (tutup tab / klik tautan internal) saat ada perubahan.
  useEffect(() => {
    if (!dirty) return;
    const message = t("cms.form.unsavedConfirm");
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement | null)?.closest("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, t]);

  const errors = state.status === "error" ? state.errors : {};
  const errorCount = Object.keys(errors).filter((k) => k !== "_form").length;

  return (
    <main
      className={cx(
        PAGE_CLS,
        "max-[600px]:pb-24",
        Boolean(history) &&
          "min-[1500px]:grid min-[1500px]:grid-cols-[minmax(0,960px)_minmax(280px,360px)] min-[1500px]:gap-x-8",
      )}
    >
      <div className="max-w-[960px] min-w-0">
        {backHref ? <BackLink href={backHref}>{t("cms.form.back")}</BackLink> : null}

        <form
          ref={formRef}
          action={formAction}
          noValidate
          onInput={() => setDirty(true)}
          onChange={() => setDirty(true)}
          className={cx(backHref && "mt-1")}
        >
          {/* Header — menempel di bawah bar atas CMS (56px) saat di-scroll agar judul, status,
            Edit/Simpan, & navigasi rekaman selalu terjangkau (feedback klien Maple). */}
          <div className="sticky top-14 z-20 flex flex-wrap items-start gap-x-4 gap-y-2 border-b border-steel bg-void pt-2 pb-4 max-[600px]:static max-[600px]:pb-3">
            <div className="min-w-0 flex-1 basis-[240px]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h1 className="t-h1 min-w-0 break-words">{title}</h1>
                {badge}
              </div>
              {intro ? <p className="mt-1 max-w-[70ch] text-[14px] text-fog">{intro}</p> : null}
              {headerNote ? <div className="mt-2">{headerNote}</div> : null}
            </div>

            <div className="flex items-center gap-2 max-[600px]:fixed max-[600px]:inset-x-0 max-[600px]:bottom-0 max-[600px]:z-30 max-[600px]:border-t max-[600px]:border-steel max-[600px]:bg-carbon max-[600px]:px-3 max-[600px]:py-2.5 max-[600px]:pb-[max(10px,env(safe-area-inset-bottom))] max-[600px]:*:h-11 max-[600px]:*:flex-1">
              {/* `key` wajib: tanpa itu React memakai ulang elemen "Edit" sebagai "Simpan", dan klik
                "Edit" ikut men-submit form. */}
              {editing ? (
                <>
                  <Button
                    key="save"
                    type="submit"
                    size="sm"
                    loading={pending}
                    loadingLabel={t("cms.form.saving")}
                  >
                    {t("cms.form.save")}
                  </Button>
                  {!isNew && !settings ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => {
                        formRef.current?.reset();
                        setDirty(false);
                        setEditing(false);
                      }}
                    >
                      {t("cms.form.discard")}
                    </Button>
                  ) : null}
                </>
              ) : (
                <Button
                  key="edit"
                  type="button"
                  size="sm"
                  variant="secondary"
                  icon={<Pencil size={14} strokeWidth={1.5} aria-hidden="true" />}
                  onClick={() => setEditing(true)}
                >
                  {t("cms.form.edit")}
                </Button>
              )}
            </div>
            {pager ? (
              <div className="flex h-9 items-center gap-1 text-[13px] text-fog">
                <span
                  aria-label={t("cms.form.pager", { current: pager.current, total: pager.total })}
                >
                  {pager.current}/{pager.total}
                </span>
                <PagerButton href={pager.prevHref} label={t("cms.form.prevRecord")}>
                  <ChevronLeft size={16} aria-hidden="true" />
                </PagerButton>
                <PagerButton href={pager.nextHref} label={t("cms.form.nextRecord")}>
                  <ChevronRight size={16} aria-hidden="true" />
                </PagerButton>
              </div>
            ) : null}
          </div>

          {/* Status bar gaya Odoo */}
          {steps && steps.length > 0 ? (
            <ol
              className="cms-scroll-x mt-3 flex pl-px min-[761px]:justify-end"
              aria-label={stepsLabel}
            >
              {steps.map((s) => (
                <li
                  key={s.code}
                  aria-current={s.code === currentStep ? "step" : undefined}
                  className={cx(
                    "relative -ml-px shrink-0 border border-steel px-3 py-1.5 text-[13px] font-medium whitespace-nowrap",
                    s.code === currentStep
                      ? cx("z-10 font-semibold", CODE_FILL[s.tone ?? "volt"])
                      : "bg-carbon text-fog",
                  )}
                >
                  {s.label}
                </li>
              ))}
            </ol>
          ) : null}

          {editing && dirty ? (
            <p className="mt-3 text-[13px] text-fog" role="status">
              {t("cms.form.unsaved")}
            </p>
          ) : null}
          {errorCount > 0 ? (
            <p
              className="mt-3 border-l-2 border-peach bg-peach-tint px-3 py-2 text-[14px] text-peach"
              role="alert"
            >
              {t("cms.form.errorSummary")}
            </p>
          ) : null}

          {tabs.length > 1 ? (
            <div
              role="tablist"
              aria-label={title}
              className="cms-scroll-x mt-4 flex border-b border-steel"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={cx(
                    "min-h-11 shrink-0 border-b-2 px-4 py-2.5 text-[14px] font-semibold whitespace-nowrap transition-colors",
                    activeTab === tab.id
                      ? "border-volt text-bone"
                      : "border-transparent text-fog hover:text-bone",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : null}

          <FormContext.Provider value={{ editing, errors, locale, activeTab }}>
            <fieldset disabled={!editing || pending} className="min-w-0">
              {children}
            </fieldset>
          </FormContext.Provider>
        </form>
      </div>

      {history ? (
        <aside className="mt-6 max-w-[960px] min-w-0 border border-steel bg-carbon p-5 max-[600px]:p-4 min-[1500px]:sticky min-[1500px]:top-[76px] min-[1500px]:mt-0 min-[1500px]:max-h-[calc(100dvh-96px)] min-[1500px]:self-start min-[1500px]:overflow-y-auto">
          {history}
        </aside>
      ) : null}
    </main>
  );
}

function PagerButton({
  href,
  label,
  children,
}: {
  href?: Route;
  label: string;
  children: ReactNode;
}) {
  const cls = "grid size-8 place-items-center border border-steel";
  return href ? (
    <Link href={href} aria-label={label} className={cx(cls, "text-bone hover:border-bone")}>
      {children}
    </Link>
  ) : (
    <span aria-hidden="true" className={cx(cls, "text-ash")}>
      {children}
    </span>
  );
}

/** Panel tab. Semua panel tetap di DOM (field ikut terkirim), yang tidak aktif disembunyikan. */
export function FormTab({ id, children }: { id: string; children: ReactNode }) {
  const { activeTab } = useFormCtx();
  const hidden = activeTab !== "" && activeTab !== id;
  return (
    <div
      id={`panel-${id}`}
      role="tabpanel"
      aria-labelledby={`tab-${id}`}
      data-tab={id}
      hidden={hidden}
    >
      {children}
    </div>
  );
}

/** Section: judul + intro + field 2 kolom (desktop). */
export function FormSection({
  title,
  intro,
  children,
  columns = 2,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
  columns?: 1 | 2;
}) {
  return (
    <section className="mt-4 min-w-0 border border-steel bg-carbon p-5 max-[600px]:p-4">
      <h2 className="t-h3">{title}</h2>
      {intro ? <p className="mt-1 max-w-[70ch] text-[13px] text-fog">{intro}</p> : null}
      <div
        className={cx(
          "mt-4 grid gap-x-6 gap-y-5",
          columns === 2 && "grid-cols-2 max-[760px]:grid-cols-1",
        )}
      >
        {children}
      </div>
    </section>
  );
}
