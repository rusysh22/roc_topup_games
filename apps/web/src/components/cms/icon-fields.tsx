"use client";

import { useEffect, useRef, useState } from "react";

import { ItemIcon } from "@/components/store/item-icon";
import { createTranslator } from "@/i18n";
import { cx } from "@/lib/cx";
import { ICON_PRESETS, isIconPreset, type IconPreset } from "@/lib/item-icons";

import { FormField, ImageInput } from "./fields";
import { FormSection, useFormCtx } from "./form-page";

export type IconValues = { iconPreset: string; iconImageUrl?: string };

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
  const [image, setImage] = useState<string | undefined>(values.iconImageUrl);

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
      setImage(objectUrl ?? (removed ? undefined : values.iconImageUrl));
    };
    form.addEventListener("change", read);
    const onReset = () =>
      window.setTimeout(() => {
        setPreset(initial);
        read();
      }, 0);
    form.addEventListener("reset", onReset);
    return () => {
      form.removeEventListener("change", read);
      form.removeEventListener("reset", onReset);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [initial, values.iconImageUrl]);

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
        <ImageInput
          field="icon.image"
          name="iconImage"
          currentUrl={values.iconImageUrl}
          aspect="aspect-square"
        />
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
          {values.iconImageUrl && editing ? (
            <label className="flex items-center gap-2 text-fog">
              <input type="checkbox" name="iconImageRemove" className="size-4 accent-volt" />
              {t("cms.icon.removeImage")}
            </label>
          ) : null}
          <div>
            <span className="text-[13px] font-semibold">{t("cms.icon.preview")}</span>
            <div
              data-testid="icon-preview"
              className="mt-2 flex w-44 items-center gap-2.5 border border-steel bg-carbon p-3.5"
            >
              <ItemIcon spec={{ preset, imageUrl: image }} qty={86} size={48} />
              <span className="num text-[20px] font-bold">86</span>
            </div>
          </div>
        </div>
      </div>
    </FormSection>
  );
}
