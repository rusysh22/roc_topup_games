"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { Route } from "next";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Combobox } from "@/components/cms/combobox";
import { TextInput } from "@/components/cms/fields";
import { errorText, FormPage, FormSection, useFormCtx } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";
import { fieldHelp, fieldLabel, type FieldKey } from "@/i18n/fields";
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

  useEffect(() => {
    const form = hiddenRef.current?.form;
    if (!form) return;
    const onReset = () => setRows(initial);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [initial]);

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
  const cols: { key: keyof AccountFieldRow; field: FieldKey; width: string }[] = [
    { key: "key", field: "accountField.key", width: "w-[130px]" },
    { key: "labelId", field: "accountField.label", width: "w-[150px]" },
    { key: "labelEn", field: "accountField.label", width: "w-[150px]" },
    { key: "type", field: "accountField.type", width: "w-[140px]" },
    { key: "regex", field: "accountField.regex", width: "w-[170px]" },
    { key: "placeholder", field: "accountField.placeholder", width: "w-[140px]" },
    { key: "options", field: "accountField.options", width: "w-[180px]" },
  ];

  return (
    <div>
      <input ref={hiddenRef} type="hidden" name="fields" value={JSON.stringify(rows)} />
      <div className="overflow-x-auto border border-steel">
        <table className="w-full border-collapse text-[13px]">
          <thead className="bg-carbon">
            <tr className="border-b border-steel text-left">
              <th scope="col" className="t-micro w-10 px-2 py-2 text-fog">
                #
              </th>
              {cols.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  title={fieldHelp(c.field, locale)}
                  className={cx("t-micro px-2 py-2 font-semibold text-fog", c.width)}
                >
                  {fieldLabel(c.field, locale)}
                  {c.key === "labelId" ? " ID" : c.key === "labelEn" ? " EN" : ""}
                </th>
              ))}
              <th scope="col" className="w-[110px]">
                <span className="sr-only">{t("cms.form.edit")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className="border-b border-steel align-top">
                <td className="px-2 py-2 text-fog">{i + 1}</td>
                {cols.map((c) => {
                  const err = errors[`fields.${i}.${c.key}`];
                  const label = `${fieldLabel(c.field, locale)}${c.key === "labelEn" ? " EN" : c.key === "labelId" ? " ID" : ""} ${i + 1}`;
                  return (
                    <td key={c.key} className="px-1.5 py-1.5">
                      {c.key === "type" ? (
                        <Combobox
                          id={`f-${i}-type`}
                          name={`_type_${i}`}
                          options={codeOptions("accountFieldType", locale)}
                          value={row.type}
                          onValueChange={(v) => update(i, { type: v as AccountFieldRow["type"] })}
                          placeholder={t("cms.combobox.placeholder")}
                          emptyText={t("cms.combobox.empty")}
                          clearLabel={t("cms.combobox.clear")}
                          disabled={!editing}
                          ariaLabel={label}
                        />
                      ) : (
                        <input
                          aria-label={label}
                          value={row[c.key]}
                          disabled={!editing || (c.key === "options" && row.type !== "select")}
                          onChange={(e) => update(i, { [c.key]: e.target.value })}
                          aria-invalid={err ? true : undefined}
                          className={cx(
                            "h-11 w-full rounded-xs border bg-graphite px-2 outline-none disabled:border-transparent disabled:bg-transparent",
                            (c.key === "key" || c.key === "regex") && "font-mono",
                            err ? "border-peach" : "border-steel focus:border-bone",
                          )}
                        />
                      )}
                      {err ? (
                        <p className="mt-1 text-[12px] text-peach">{errorText(locale, err)}</p>
                      ) : null}
                    </td>
                  );
                })}
                <td className="px-1.5 py-1.5">
                  {editing ? (
                    <div className="flex">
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
