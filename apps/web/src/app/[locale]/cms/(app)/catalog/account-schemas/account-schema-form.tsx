"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { Route } from "next";
import { useRef, useState, type ReactNode } from "react";

import { Combobox } from "@/components/cms/combobox";
import { CONTROL_H, inputCls } from "@/components/cms/control";
import { TextInput } from "@/components/cms/fields";
import { errorText, FormPage, FormSection, useFormCtx } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { LabeledField } from "@/components/cms/page";
import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";
import { fieldHelp, fieldLabel, type FieldKey } from "@/i18n/fields";
import { useFormReset } from "@/lib/hooks";
import { cx } from "@/lib/cx";

export type AccountFieldRow = {
  key: string;
  labelId: string;
  labelEn: string;
  type: "text" | "number" | "select";
  regex: string;
  placeholder: string;
  options: string;
};

const EMPTY: AccountFieldRow = {
  key: "",
  labelId: "",
  labelEn: "",
  type: "text",
  regex: "",
  placeholder: "",
  options: "",
};

export function AccountSchemaForm({
  locale,
  values,
  action,
  backHref,
  pager,
  history,
  headerNote,
}: {
  locale: Locale;
  values: { name: string; fields: AccountFieldRow[] } | null;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
  pager?: { current: number; total: number; prevHref?: Route; nextHref?: Route };
  history?: ReactNode;
  headerNote?: ReactNode;
}) {
  const t = createTranslator(locale);
  return (
    <FormPage
      locale={locale}
      title={values ? values.name : t("cms.form.newTitle", { name: t("cms.items.accountSchemas") })}
      backHref={backHref}
      pager={pager}
      action={action}
      isNew={!values}
      history={history}
      headerNote={headerNote}
    >
      <FormSection
        title={t("cms.accountSchema.sections.general")}
        intro={t("cms.accountSchema.sections.generalIntro")}
      >
        <TextInput
          field="accountSchema.name"
          name="name"
          defaultValue={values?.name}
          required
          maxLength={60}
        />
      </FormSection>
      <FormSection
        title={t("cms.accountSchema.sections.fields")}
        intro={t("cms.accountSchema.sections.fieldsIntro")}
        columns={1}
      >
        <FieldLines
          initial={
            values?.fields ?? [{ ...EMPTY, key: "userId", labelId: "User ID", labelEn: "User ID" }]
          }
        />
      </FormSection>
    </FormPage>
  );
}

/**
 * Line table (09 §2.2 section berulang): baris field skema, tambah/hapus/urutkan.
 * Dikirim sebagai JSON di input tersembunyi `fields`; validasi tetap di server (Zod).
 */
function FieldLines({ initial }: { initial: AccountFieldRow[] }) {
  const { locale, editing, errors } = useFormCtx();
  const t = createTranslator(locale);
  const [rows, setRows] = useState<AccountFieldRow[]>(initial);
  const hiddenRef = useRef<HTMLInputElement>(null);

  useFormReset(hiddenRef, () => setRows(initial));

  function update(i: number, patch: Partial<AccountFieldRow>) {
    setRows((list) => list.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    hiddenRef.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function move(i: number, d: -1 | 1) {
    setRows((list) => {
      const next = [...list];
      const [item] = next.splice(i, 1);
      next.splice(i + d, 0, item!);
      return next;
    });
  }

  const listError = errorText(locale, errors.fields);
  const cols: { key: keyof AccountFieldRow; field: FieldKey; suffix?: string }[] = [
    { key: "key", field: "accountField.key" },
    { key: "type", field: "accountField.type" },
    { key: "labelId", field: "accountField.label", suffix: " ID" },
    { key: "labelEn", field: "accountField.label", suffix: " EN" },
    { key: "placeholder", field: "accountField.placeholder" },
    { key: "regex", field: "accountField.regex" },
    { key: "options", field: "accountField.options" },
  ];

  return (
    <div>
      <input ref={hiddenRef} type="hidden" name="fields" value={JSON.stringify(rows)} />
      <ol className="space-y-3" aria-label={t("cms.accountSchema.sections.fields")}>
        {rows.map((row, i) => (
          <li key={i} className="border border-steel p-4 max-[600px]:p-3">
            <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
              <span className="min-w-0 truncate font-semibold">
                {i + 1}. {(locale === "id" ? row.labelId : row.labelEn) || row.labelId || row.key}
              </span>
              {editing ? (
                <div className="flex shrink-0">
                  <IconBtn
                    label={t("cms.form.moveUp", { n: i + 1 })}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp size={14} aria-hidden="true" />
                  </IconBtn>
                  <IconBtn
                    label={t("cms.form.moveDown", { n: i + 1 })}
                    disabled={i === rows.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown size={14} aria-hidden="true" />
                  </IconBtn>
                  <IconBtn
                    label={t("cms.form.removeRow", { n: i + 1 })}
                    danger
                    onClick={() => setRows((l) => l.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </IconBtn>
                </div>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 max-[720px]:grid-cols-1">
              {cols.map((c) => {
                // Pilihan hanya berlaku untuk tipe daftar; selain itu kolomnya tidak ditampilkan.
                if (c.key === "options" && row.type !== "select") return null;
                const err = errors[`fields.${i}.${c.key}`];
                const text = `${fieldLabel(c.field, locale)}${c.suffix ?? ""}`;
                const id = `f-${i}-${c.key}`;
                return (
                  <LabeledField
                    key={c.key}
                    label={text}
                    htmlFor={id}
                    help={editing ? fieldHelp(c.field, locale) : undefined}
                    error={err ? errorText(locale, err) : undefined}
                  >
                    {c.key === "type" ? (
                      <Combobox
                        id={id}
                        name={`_type_${i}`}
                        options={codeOptions("accountFieldType", locale)}
                        value={row.type}
                        onValueChange={(v) => update(i, { type: v as AccountFieldRow["type"] })}
                        placeholder={t("cms.combobox.placeholder")}
                        emptyText={t("cms.combobox.empty")}
                        clearLabel={t("cms.combobox.clear")}
                        disabled={!editing}
                        ariaLabel={`${text} ${i + 1}`}
                      />
                    ) : (
                      <input
                        id={id}
                        aria-label={`${text} ${i + 1}`}
                        value={row[c.key]}
                        disabled={!editing}
                        onChange={(e) => update(i, { [c.key]: e.target.value })}
                        aria-invalid={err ? true : undefined}
                        aria-describedby={err ? `${id}-err` : editing ? `${id}-help` : undefined}
                        className={inputCls(
                          Boolean(err),
                          cx(CONTROL_H, (c.key === "key" || c.key === "regex") && "font-mono"),
                        )}
                      />
                    )}
                  </LabeledField>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      {listError ? <p className="mt-2 text-[13px] text-peach">{listError}</p> : null}
      {editing && rows.length < 5 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2"
          icon={<Plus size={14} aria-hidden="true" />}
          onClick={() => setRows((l) => [...l, { ...EMPTY }])}
        >
          {t("cms.form.addRow")}
        </Button>
      ) : null}
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "grid size-9 place-items-center text-fog disabled:text-ash",
        danger ? "hover:text-peach" : "hover:text-bone",
      )}
    >
      {children}
    </button>
  );
}
