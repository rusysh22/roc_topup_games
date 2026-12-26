"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";

import { InfoTip } from "@/components/ui/info-tip";

import { createTranslator, type Locale } from "@/i18n";
import { localePath } from "@/lib/routes";

export type SavedOption = {
  id: string;
  label: string;
  summary: string;
  values: Record<string, string>;
};

/** "ID tersimpan" (CHK-04): memilih mengisi field akun; "Isi manual" = field dikosongkan. */
export function SavedIdPicker({
  saved,
  value,
  locale,
  onPick,
}: {
  saved: SavedOption[];
  value: string;
  locale: Locale;
  onPick: (id: string) => void;
}) {
  const t = createTranslator(locale);
  return (
    <div className="mb-4">
      <label htmlFor="saved-id" className="mb-1.5 block text-[13px] leading-5 font-medium">
        {t("checkout.account.saved.label")}
      </label>
      <div className="relative flex h-12 items-center border border-steel bg-graphite transition-colors duration-[140ms] focus-within:border-bone">
        <select
          id="saved-id"
          value={value}
          onChange={(e) => onPick(e.target.value)}
          className="h-full w-full appearance-none bg-transparent pr-10 pl-3.5 outline-none"
        >
          <option value="">{t("checkout.account.saved.manual")}</option>
          {saved.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label ? `${s.label} (${s.summary})` : s.summary}
            </option>
          ))}
        </select>
        <ChevronDown
          size={18}
          strokeWidth={1.5}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 text-fog"
        />
      </div>
    </div>
  );
}

/** "Simpan ID ini" (CHK-16) — disimpan saat pembeli menekan Bayar di konfirmasi. */
export function SaveIdOption({
  checked,
  canSaveMore,
  max,
  locale,
  onChange,
}: {
  checked: boolean;
  canSaveMore: boolean;
  max: number;
  locale: Locale;
  onChange: (value: boolean) => void;
}) {
  const t = createTranslator(locale);
  if (!canSaveMore) {
    return (
      <p className="mt-3 text-[13px] leading-5 text-fog">
        {t("checkout.account.saved.limit", { max })}{" "}
        <Link
          href={localePath(locale, "/account/game-ids")}
          className="text-bone underline underline-offset-4 hover:text-volt"
        >
          {t("checkout.account.saved.manage")}
        </Link>
      </p>
    );
  }
  return (
    <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[14px] leading-5">
      <input
        type="checkbox"
        name="save-id"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-[18px] flex-none accent-volt"
      />
      <span>
        {t("checkout.account.saved.save")}
        <InfoTip className="ml-1 -my-1">{t("checkout.account.saved.saveHint")}</InfoTip>
      </span>
    </label>
  );
}
