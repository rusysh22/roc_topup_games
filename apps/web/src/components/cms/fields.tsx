"use client";

import { Info } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { createTranslator } from "@/i18n";
import { fieldHelp, fieldLabel, type FieldKey } from "@/i18n/fields";
import { IMAGE_GUIDES } from "@/i18n/image-guide";
import { useFormReset } from "@/lib/hooks";
import { cx } from "@/lib/cx";

import { Combobox, type ComboOption } from "./combobox";
import { CONTROL_WIDTH, fileCls, inputCls, type ControlWidth } from "./control";
import { errorText, useFormCtx } from "./form-page";
import { ImageGuidePanel } from "./image-guide";

/**
 * Field CMS — 09 §2.5. Setiap field lewat `FormField` dengan kunci `fields.ts`:
 * label + tombol ⓘ (bantuan fungsional, lalu "Nama teknis: model.field"), `*` peach di
 * LUAR `<label>`, error di bawah (kode → `cms.errors.*`).
 */
export function FormField({
  field,
  htmlFor,
  required,
  error,
  wide,
  width = "full",
  children,
  extra,
}: {
  field: FieldKey;
  htmlFor: string;
  required?: boolean;
  error?: string;
  wide?: boolean;
  /** Lebar maksimum kontrol sesuai jenis isian (labelnya tetap selebar kolom). */
  width?: ControlWidth;
  children: ReactNode;
  extra?: ReactNode;
}) {
  const { locale } = useFormCtx();
  const t = createTranslator(locale);
  const [helpOpen, setHelpOpen] = useState(false);
  const label = fieldLabel(field, locale);
  const helpId = `${htmlFor}-help`;
  const errId = `${htmlFor}-err`;
  const guide = IMAGE_GUIDES[field];
  return (
    <div className={cx("min-w-0", wide && "col-span-full")}>
      <div className="mb-1.5 flex min-h-6 items-center gap-1.5">
        <label htmlFor={htmlFor} className="text-[13px] leading-5 font-medium">
          {label}
        </label>
        {required ? (
          <span className="text-[13px] text-peach" aria-hidden="true">
            *
          </span>
        ) : null}
        <button
          type="button"
          aria-label={t("cms.form.help", { label })}
          aria-expanded={helpOpen}
          aria-controls={helpId}
          onClick={() => setHelpOpen((v) => !v)}
          className="grid size-5 place-items-center text-ash transition-colors hover:text-bone"
        >
          <Info size={14} strokeWidth={1.5} aria-hidden="true" />
        </button>
        {extra ? <span className="ml-auto">{extra}</span> : null}
      </div>
      {helpOpen ? (
        <div
          id={helpId}
          className="mb-2 border-l-2 border-steel bg-graphite px-3 py-2 text-[12px] leading-5 text-fog"
        >
          {fieldHelp(field, locale)}
          {guide ? <ImageGuidePanel guide={guide} locale={locale} /> : null}
          <span className="mt-0.5 block text-ash">
            {t("cms.form.technicalName", { name: field })}
          </span>
        </div>
      ) : null}
      {width === "full" ? children : <div className={CONTROL_WIDTH[width]}>{children}</div>}
      {error ? (
        <p id={errId} className="mt-1.5 text-[13px] leading-5 text-peach">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function useFieldError(name: string) {
  const { errors, locale } = useFormCtx();
  return errorText(locale, errors[name]);
}

export function TextInput({
  id: fixedId,
  field,
  name,
  defaultValue,
  required,
  wide,
  mono,
  type = "text",
  inputMode,
  maxLength,
  placeholder,
  width,
  suffix,
}: {
  /** ID tetap bila elemen dirujuk dari luar (tautan, uji). */
  id?: string;
  field: FieldKey;
  name: string;
  defaultValue?: string | number | null;
  required?: boolean;
  wide?: boolean;
  mono?: boolean;
  type?: "text" | "number" | "email" | "tel";
  inputMode?: "numeric" | "text";
  maxLength?: number;
  placeholder?: string;
  width?: ControlWidth;
  /** Satuan di belakang isian, mis. "%". */
  suffix?: string;
}) {
  const autoId = useId();
  const id = fixedId ?? autoId;
  const error = useFieldError(name);
  return (
    <FormField
      field={field}
      htmlFor={id}
      required={required}
      error={error}
      wide={wide}
      width={width}
    >
      <div className={cx(suffix && "flex items-center gap-2")}>
        <input
          id={id}
          name={name}
          type={type}
          inputMode={inputMode}
          defaultValue={defaultValue ?? ""}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          aria-required={required || undefined}
          className={inputCls(Boolean(error), cx("h-11", mono && "font-mono"))}
        />
        {suffix ? (
          <span className="text-[14px] text-fog" aria-hidden="true">
            {suffix}
          </span>
        ) : null}
      </div>
    </FormField>
  );
}

export function TextArea({
  field,
  name,
  defaultValue,
  required,
  rows = 5,
  maxLength,
}: {
  field: FieldKey;
  name: string;
  defaultValue?: string | null;
  required?: boolean;
  rows?: number;
  maxLength?: number;
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <FormField field={field} htmlFor={id} required={required} error={error} wide>
      <textarea
        id={id}
        name={name}
        rows={rows}
        maxLength={maxLength}
        defaultValue={defaultValue ?? ""}
        aria-invalid={error ? true : undefined}
        className={inputCls(Boolean(error), "py-2.5 leading-6")}
      />
    </FormField>
  );
}

/** Pemisah ribuan sesuai locale tanpa Intl (konsisten dengan `formatInteger`). */
export function groupDigits(digits: string, sep: string): string {
  const clean = digits.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

/** Input Rupiah — 09 §2.5: pemisah ribuan saat mengetik, disimpan integer di server. */
export function MoneyInput({
  id: fixedId,
  field,
  name,
  defaultValue,
  required,
  onAmountChange,
  errorName,
}: {
  /** ID tetap bila elemen dirujuk dari luar (tautan, uji). */
  id?: string;
  field: FieldKey;
  name: string;
  defaultValue?: bigint | null;
  required?: boolean;
  onAmountChange?: (value: bigint | null) => void;
  errorName?: string;
}) {
  const autoId = useId();
  const id = fixedId ?? autoId;
  const { locale } = useFormCtx();
  const sep = locale === "id" ? "." : ",";
  const error = useFieldError(errorName ?? name);
  return (
    <FormField width="money" field={field} htmlFor={id} required={required} error={error}>
      <MoneyBox
        id={id}
        name={name}
        sep={sep}
        defaultValue={defaultValue}
        invalid={Boolean(error)}
        onAmountChange={onAmountChange}
      />
    </FormField>
  );
}

/** Input jumlah/kuantitas bulat dengan pemisah ribuan saat mengetik (server membuang pemisah). */
export function NumberInput({
  id: fixedId,
  field,
  name,
  defaultValue,
  required,
  suffix,
}: {
  /** ID tetap bila elemen dirujuk dari luar (tautan, uji). */
  id?: string;
  field: FieldKey;
  name: string;
  defaultValue?: number | string | null;
  required?: boolean;
  suffix?: string;
}) {
  const autoId = useId();
  const id = fixedId ?? autoId;
  const { locale } = useFormCtx();
  const sep = locale === "id" ? "." : ",";
  const error = useFieldError(name);
  const initial =
    defaultValue === null || defaultValue === undefined || defaultValue === ""
      ? ""
      : groupDigits(String(defaultValue), sep);
  return (
    <FormField width="number" field={field} htmlFor={id} required={required} error={error}>
      <div
        className={cx(
          "flex h-11 items-center rounded-xs border bg-graphite has-[:disabled]:border-transparent has-[:disabled]:bg-transparent",
          error ? "border-peach" : "border-steel focus-within:border-bone",
        )}
      >
        <input
          id={id}
          name={name}
          inputMode="numeric"
          autoComplete="off"
          defaultValue={initial}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          aria-required={required || undefined}
          onInput={(e) => {
            const el = e.currentTarget;
            el.value = groupDigits(el.value, sep);
          }}
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-[14px] tabular-nums outline-none disabled:px-0"
        />
        {suffix ? (
          <span className="px-3 text-[13px] text-fog" aria-hidden="true">
            {suffix}
          </span>
        ) : null}
      </div>
    </FormField>
  );
}

/** Kotak uang tanpa label (dipakai juga di line table harga tier). */
export function MoneyBox({
  id,
  name,
  sep,
  defaultValue,
  invalid,
  onAmountChange,
  label,
}: {
  id?: string;
  name: string;
  sep: string;
  defaultValue?: bigint | null;
  invalid?: boolean;
  onAmountChange?: (value: bigint | null) => void;
  label?: string;
}) {
  const initial =
    defaultValue === null || defaultValue === undefined
      ? ""
      : groupDigits(defaultValue.toString(), sep);
  return (
    <div
      className={cx(
        "flex h-11 items-center rounded-xs border bg-graphite has-[:disabled]:border-transparent has-[:disabled]:bg-transparent",
        invalid ? "border-peach" : "border-steel focus-within:border-bone",
      )}
    >
      <span className="pl-3 text-[13px] text-fog in-[:disabled]:pl-0" aria-hidden="true">
        Rp
      </span>
      <input
        id={id}
        name={name}
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid || undefined}
        defaultValue={initial}
        onInput={(e) => {
          const el = e.currentTarget;
          const grouped = groupDigits(el.value, sep);
          el.value = grouped;
          const digits = grouped.replace(/\D/g, "");
          onAmountChange?.(digits ? BigInt(digits) : null);
        }}
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-[14px] tabular-nums outline-none disabled:text-bone"
      />
    </div>
  );
}

export function Toggle({
  field,
  name,
  defaultChecked,
}: {
  field: FieldKey;
  name: string;
  defaultChecked?: boolean;
}) {
  const id = useId();
  const { locale } = useFormCtx();
  const t = createTranslator(locale);
  return (
    <FormField field={field} htmlFor={id}>
      <label className="inline-flex h-11 cursor-pointer items-center gap-3 has-[:disabled]:cursor-default">
        <input
          id={id}
          type="checkbox"
          name={name}
          defaultChecked={defaultChecked}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-6 w-11 border border-steel bg-graphite transition-colors peer-checked:border-volt peer-checked:bg-volt-tint peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-volt after:absolute after:top-[3px] after:left-[3px] after:size-4 after:bg-fog after:transition-transform peer-checked:after:translate-x-5 peer-checked:after:bg-volt"
        />
        <span className="text-[14px] text-fog peer-checked:hidden">{t("cms.list.no")}</span>
        <span className="hidden text-[14px] text-volt peer-checked:inline">
          {t("cms.list.yes")}
        </span>
      </label>
    </FormField>
  );
}

export function SelectInput({
  id: fixedId,
  field,
  name,
  options,
  defaultValue,
  required,
  allowEmpty,
  onValueChange,
  value,
}: {
  /** ID tetap bila elemen dirujuk dari luar (tautan, uji). */
  id?: string;
  field: FieldKey;
  name: string;
  options: readonly ComboOption[];
  defaultValue?: string | null;
  required?: boolean;
  allowEmpty?: boolean;
  onValueChange?: (value: string) => void;
  value?: string;
}) {
  const autoId = useId();
  const id = fixedId ?? autoId;
  const { locale, editing } = useFormCtx();
  const t = createTranslator(locale);
  const error = useFieldError(name);
  return (
    <FormField width="select" field={field} htmlFor={id} required={required} error={error}>
      <Combobox
        id={id}
        name={name}
        options={options}
        defaultValue={defaultValue ?? ""}
        value={value}
        onValueChange={onValueChange}
        placeholder={allowEmpty ? t("cms.combobox.none") : t("cms.combobox.placeholder")}
        emptyText={t("cms.combobox.empty")}
        clearLabel={t("cms.combobox.clear")}
        allowEmpty={allowEmpty}
        disabled={!editing}
        invalid={Boolean(error)}
        describedBy={error ? `${id}-err` : undefined}
        required={required}
      />
    </FormField>
  );
}

/**
 * Field bilingual — 09 §2.5: tab kecil ID | EN di dalam field + indikator
 * "Belum diterjemahkan" bila EN kosong (EN kosong → storefront memakai teks ID).
 */
export function BilingualInput({
  field,
  names,
  values,
  required,
  multiline,
  maxLength,
}: {
  field: FieldKey;
  names: readonly [string, string];
  values: readonly [string | null | undefined, string | null | undefined];
  required?: boolean;
  multiline?: boolean;
  maxLength?: number;
}) {
  const id = useId();
  const { locale, errors } = useFormCtx();
  const t = createTranslator(locale);
  const [lang, setLang] = useState<0 | 1>(0);
  const [enFilled, setEnFilled] = useState(Boolean(values[1]));
  const enRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const errorCode = errors[names[0]] ?? errors[names[1]];
  const error = errorText(locale, errorCode);

  useFormReset(enRef, () => setEnFilled(Boolean(values[1])));

  // Error di salah satu bahasa → tampilkan tab bahasa itu.
  const [lastError, setLastError] = useState(errorCode);
  if (lastError !== errorCode) {
    setLastError(errorCode);
    if (errors[names[1]] && !errors[names[0]]) setLang(1);
    else if (errors[names[0]]) setLang(0);
  }

  const tabs = (
    <span role="tablist" aria-label={t("cms.form.langTabs")} className="flex items-center gap-0">
      {(["ID", "EN"] as const).map((code, i) => (
        <button
          key={code}
          type="button"
          role="tab"
          aria-selected={lang === i}
          onClick={() => setLang(i as 0 | 1)}
          className={cx(
            "h-6 border border-steel px-2 text-[11px] font-bold -ml-px",
            lang === i ? "border-bone text-bone" : "text-fog hover:text-bone",
          )}
        >
          {code}
          {i === 1 && !enFilled ? (
            <span className="sr-only"> — {t("cms.form.untranslated")}</span>
          ) : null}
        </button>
      ))}
    </span>
  );

  const common = (i: 0 | 1) => ({
    id: i === lang ? id : `${id}-${i}`,
    name: names[i],
    defaultValue: values[i] ?? "",
    maxLength,
    hidden: i !== lang,
    "aria-invalid": errors[names[i]] ? true : undefined,
    "aria-required": (i === 0 && required) || undefined,
    lang: i === 0 ? "id" : "en",
    onInput:
      i === 1
        ? (e: { currentTarget: { value: string } }) =>
            setEnFilled(e.currentTarget.value.trim() !== "")
        : undefined,
  });

  return (
    <FormField
      field={field}
      htmlFor={id}
      required={required}
      error={error}
      wide={multiline}
      extra={tabs}
    >
      {multiline ? (
        <>
          <textarea
            {...common(0)}
            rows={5}
            className={inputCls(Boolean(errors[names[0]]), "py-2.5 leading-6")}
          />
          <textarea
            ref={enRef}
            {...common(1)}
            rows={5}
            className={inputCls(Boolean(errors[names[1]]), "py-2.5 leading-6")}
          />
        </>
      ) : (
        <>
          <input {...common(0)} className={inputCls(Boolean(errors[names[0]]), "h-11")} />
          <input
            ref={enRef}
            {...common(1)}
            className={inputCls(Boolean(errors[names[1]]), "h-11")}
          />
        </>
      )}
      {!enFilled ? (
        <p className="mt-1.5 text-[12px] text-fog">EN: {t("cms.form.untranslated")}</p>
      ) : null}
    </FormField>
  );
}

export function ImageInput({
  field,
  name,
  currentUrl,
  aspect = "aspect-[3/4]",
}: {
  field: FieldKey;
  name: string;
  currentUrl?: string;
  aspect?: string;
}) {
  const id = useId();
  const { locale, editing } = useFormCtx();
  const t = createTranslator(locale);
  const error = useFieldError(name);
  const [preview, setPreview] = useState<string | undefined>(undefined);
  const [tooBig, setTooBig] = useState(false);
  const shown = preview ?? currentUrl;
  const guide = IMAGE_GUIDES[field];

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  return (
    <FormField field={field} htmlFor={id} error={tooBig ? t("cms.errors.imageTooLarge") : error}>
      <div className="flex items-start gap-4">
        <div
          className={cx(
            "grid w-28 shrink-0 place-items-center overflow-hidden border border-steel bg-graphite",
            aspect,
          )}
        >
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal / media CMS
            <img
              src={shown}
              alt={t("cms.form.currentImage")}
              className={cx("size-full", guide?.uncropped ? "object-contain" : "object-cover")}
            />
          ) : (
            <span className="px-2 text-center text-[12px] text-ash">{t("cms.form.noImage")}</span>
          )}
        </div>
        <div className={cx(!editing && "hidden")}>
          <input
            id={id}
            type="file"
            name={name}
            accept="image/png,image/jpeg,image/webp"
            aria-invalid={error || tooBig ? true : undefined}
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              setTooBig(Boolean(file && file.size > 2 * 1024 * 1024));
              setPreview(file ? URL.createObjectURL(file) : undefined);
            }}
            className={fileCls}
          />
          <p className="mt-1.5 text-[12px] text-fog">
            {guide ? (
              <span className="block font-semibold text-bone">
                {t("cms.imageGuide.bestSize", {
                  width: guide.width,
                  height: guide.height,
                  ratio: guide.ratio,
                })}
              </span>
            ) : null}
            {t("cms.form.uploadHint")}
          </p>
        </div>
      </div>
    </FormField>
  );
}

export function DateTimeInput({
  id: fixedId,
  field,
  name,
  defaultValue,
  dateOnly,
}: {
  /** ID tetap bila elemen dirujuk dari luar (tautan, uji). */
  id?: string;
  field: FieldKey;
  name: string;
  defaultValue?: string;
  /** Hanya tanggal, tanpa jam. */
  dateOnly?: boolean;
}) {
  const autoId = useId();
  const id = fixedId ?? autoId;
  const error = useFieldError(name);
  return (
    <FormField width="date" field={field} htmlFor={id} error={error}>
      <input
        id={id}
        type={dateOnly ? "date" : "datetime-local"}
        name={name}
        defaultValue={defaultValue ?? ""}
        aria-invalid={error ? true : undefined}
        className={inputCls(Boolean(error), "h-11")}
      />
    </FormField>
  );
}

/** Pilihan banyak (kotak centang) dalam kisi rapi; daftar panjang bergulir di dalam kotaknya. */
export function CheckGroup({
  field,
  name,
  options,
  values,
}: {
  field: FieldKey;
  name: string;
  options: readonly { value: string; label: ReactNode }[];
  values: readonly string[];
}) {
  const { locale } = useFormCtx();
  return (
    <fieldset className="col-span-full min-w-0">
      <legend className="mb-1.5 text-[13px] leading-5 font-medium">
        {fieldLabel(field, locale)}
      </legend>
      <div className="grid max-h-48 grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-4 overflow-y-auto border border-steel bg-graphite px-3 py-1.5 max-[600px]:max-h-60">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-9 min-w-0 cursor-pointer items-center gap-2.5 text-[14px]"
          >
            <input
              type="checkbox"
              name={name}
              value={o.value}
              defaultChecked={values.includes(o.value)}
              className="size-4 shrink-0 accent-volt"
            />
            <span className="min-w-0 truncate">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
