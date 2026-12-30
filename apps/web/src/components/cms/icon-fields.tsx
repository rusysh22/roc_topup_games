"use client";

import { useEffect, useRef, useState } from "react";

import { ItemIcon } from "@/components/store/item-icon";
import { createTranslator } from "@/i18n";
import type { FieldKey } from "@/i18n/fields";
import { cx } from "@/lib/cx";
import { useFormReset } from "@/lib/hooks";
import { ICON_PRESETS, isIconPreset, type IconPreset, type ItemIconSpec } from "@/lib/item-icons";

import { FormField, ImageInput } from "./fields";
import { FormSection, useFormCtx } from "./form-page";

export type IconValues = { iconPreset: string; iconImageUrl?: string };

/**
 * Unggah gambar nominal + hapus latar + pratinjau kartu. Dipakai form Kategori, Grup nominal
 * (sebagai pengganti preset), dan SKU (sebagai pengganti gambar grup). Isian dibaca server lewat
 * `iconImage()` di `server/cms-actions.ts`.
 */
export function IconImageFields({
  field,
  currentUrl,
  fallback,
  qty = 86,
  removeLabel,
}: {
  field: FieldKey;
  currentUrl?: string;
  /** Yang tampil di kartu bila tidak ada gambar unggahan. */
  fallback: ItemIconSpec;
  qty?: number;
  removeLabel: string;
}) {
  const { locale, editing } = useFormCtx();
  const t = createTranslator(locale);
  const ref = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<string | undefined>(currentUrl);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let objectUrl: string | undefined;
    const read = () => {
      const file = (form.elements.namedItem("iconImage") as HTMLInputElement | null)?.files?.[0];
      const removed = Boolean(
        (form.elements.namedItem("iconImageRemove") as HTMLInputElement | null)?.checked,
      );
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = file ? URL.createObjectURL(file) : undefined;
      setImage(objectUrl ?? (removed ? undefined : currentUrl));
    };
    form.addEventListener("change", read);
    return () => {
      form.removeEventListener("change", read);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [currentUrl]);

  useFormReset(ref, () => setImage(currentUrl));

  return (
    <div ref={ref} className="contents">
      <ImageInput field={field} name="iconImage" currentUrl={currentUrl} aspect="aspect-square" />
      <div className="flex flex-col gap-3 text-[13px]">
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            name="iconRemoveBg"
            defaultChecked
            disabled={!editing}
            className="mt-0.5 size-4 accent-volt"
          />
          <span>
            {t("cms.icon.removeBg")}
            <span className="mt-0.5 block text-fog">{t("cms.icon.removeBgNote")}</span>
          </span>
        </label>
        {currentUrl && editing ? (
          <label className="flex items-center gap-2 text-fog">
            <input type="checkbox" name="iconImageRemove" className="size-4 accent-volt" />
            {removeLabel}
          </label>
        ) : null}
        <div>
          <span className="text-[13px] font-semibold">{t("cms.icon.preview")}</span>
          <div
            data-testid="icon-preview"
            className="mt-2 flex w-44 items-center gap-2.5 border border-steel bg-carbon p-3.5"
          >
            <ItemIcon
              spec={{ ...fallback, ...(image && { imageUrl: image }) }}
              qty={qty}
              size={48}
            />
            <span className="num text-[20px] font-bold">{qty}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Ikon nominal per kategori (D-046): pilih preset bawaan atau unggah PNG (opsi hapus latar
 * polos otomatis). Pratinjau kartu langsung di sebelahnya, seperti pop up info (D-041).
 */
export function IconFields({ values }: { values: IconValues }) {
  const { locale, editing } = useFormCtx();
  const t = createTranslator(locale);
  const ref = useRef<HTMLDivElement>(null);
  const initial: IconPreset = isIconPreset(values.iconPreset) ? values.iconPreset : "diamond";
  const [preset, setPreset] = useState<IconPreset>(initial);

  useFormReset(ref, () => setPreset(initial));

  return (
    <FormSection title={t("cms.icon.section")} intro={t("cms.icon.intro")}>
      <div ref={ref} className="contents">
        <FormField field="icon.preset" htmlFor="icon-preset-diamond" wide>
          <div role="radiogroup" className="grid grid-cols-10 gap-2 max-[600px]:grid-cols-4">
            {ICON_PRESETS.map((p) => (
              <label
                key={p}
                className={cx(
                  "flex cursor-pointer flex-col items-center gap-1.5 border px-1 py-2.5 text-[11px] transition-colors has-[:disabled]:cursor-default",
                  preset === p ? "border-volt bg-volt-tint text-bone" : "border-steel text-fog",
                )}
              >
                <input
                  id={`icon-preset-${p}`}
                  type="radio"
                  name="iconPreset"
                  value={p}
                  checked={preset === p}
                  disabled={!editing}
                  onChange={() => setPreset(p)}
                  className="sr-only"
                />
                <ItemIcon spec={{ preset: p }} size={40} />
                {t(`cms.icon.presets.${p}`)}
              </label>
            ))}
          </div>
        </FormField>
        <IconImageFields
          field="icon.image"
          currentUrl={values.iconImageUrl}
          fallback={{ preset }}
          removeLabel={t("cms.icon.removeImage")}
        />
      </div>
    </FormSection>
  );
}
