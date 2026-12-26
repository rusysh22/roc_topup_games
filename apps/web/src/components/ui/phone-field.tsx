"use client";

import { useState, type ComponentProps } from "react";

import { groupPhone, phoneExample, smartPhoneInput } from "@/lib/phone-input";

import { CountryCodePicker } from "./country-code-picker";
import { TextField } from "./text-field";

/**
 * Field nomor HP + kode negara dengan isi otomatis (R8): tempel "+62 812-…", "0812 …",
 * "62812…" → kode negara terdeteksi, spasi/strip dibuang, tampil "0812-3456-7890".
 * Tanpa `value` = mode tak terkontrol untuk form server action (`name` & `ccName`).
 */
export function PhoneField({
  value,
  countryCode,
  defaultValue = "",
  defaultCountryCode = "62",
  onChange,
  ccName,
  ccLabel,
  locale,
  withCountry = true,
  ...field
}: Omit<ComponentProps<typeof TextField>, "value" | "defaultValue" | "onChange" | "leading"> & {
  value?: string;
  countryCode?: string;
  defaultValue?: string;
  defaultCountryCode?: string;
  onChange?: (next: { countryCode: string; local: string }) => void;
  ccName?: string;
  ccLabel: string;
  locale: string;
  /** false = hanya Indonesia (tanpa pemilih kode negara). */
  withCountry?: boolean;
}) {
  const [inner, setInner] = useState(() => ({
    countryCode: defaultCountryCode,
    local: smartPhoneInput(defaultValue, defaultCountryCode).local,
  }));
  const cc = countryCode ?? inner.countryCode;
  const local = value ?? inner.local;

  function update(next: { countryCode: string; local: string }) {
    if (value === undefined) setInner(next);
    onChange?.(next);
  }

  return (
    <TextField
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      {...field}
      placeholder={phoneExample(withCountry ? cc : "62") ?? field.placeholder}
      value={local}
      onChange={(e) => {
        const r = smartPhoneInput(e.target.value, cc);
        update(withCountry ? r : { countryCode: "62", local: r.local });
      }}
      leading={
        withCountry ? (
          <CountryCodePicker
            name={ccName}
            label={ccLabel}
            value={cc}
            onChange={(code) => update({ countryCode: code, local: groupPhone(local, code) })}
            locale={locale}
          />
        ) : undefined
      }
    />
  );
}
