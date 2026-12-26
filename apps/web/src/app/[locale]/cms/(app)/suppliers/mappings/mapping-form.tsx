"use client";

import { Plus } from "lucide-react";
import { useActionState } from "react";

import { Combobox } from "@/components/cms/combobox";
import { groupDigits } from "@/components/cms/fields";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { fieldLabel } from "@/i18n/fields";

export function SkuSupplierForm({
  locale,
  skus,
  suppliers,
  action,
}: {
  locale: Locale;
  skus: { id: string; code: string; nameId: string; game: { nameId: string } }[];
  suppliers: { id: string; code: string; name: string }[];
  action: (state: FormState, fd: FormData) => Promise<FormState>;
}) {
  const t = createTranslator(locale);
  const sep = locale === "id" ? "." : ",";
  const [state, formAction, pending] = useActionState(action, INITIAL_FORM_STATE);

  return (
    <form
      action={formAction}
      data-testid="sku-supplier-form"
      className="border border-steel bg-carbon p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="t-h3">{t("cms.skuSuppliers.formTitle")}</h2>
        <span className="text-[12px] text-fog">{t("cms.skuSuppliers.priorityHint")}</span>
      </div>
      <div className="grid grid-cols-5 gap-3 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
        <div>
          <label htmlFor="map-sku" className="mb-1 block text-[12px] text-fog">
            {fieldLabel("skuSupplier.skuId", locale)}
          </label>
          <Combobox
            id="map-sku"
            name="skuId"
            required
            compact
            options={skus.map((s) => ({
              value: s.id,
              label: `${s.code} · ${s.game.nameId} — ${s.nameId}`,
            }))}
            placeholder={t("cms.combobox.search")}
            emptyText={t("cms.combobox.empty")}
            clearLabel={t("cms.combobox.clear")}
          />
        </div>
        <div>
          <label htmlFor="map-supplier" className="mb-1 block text-[12px] text-fog">
            {fieldLabel("skuSupplier.supplierId", locale)}
          </label>
          <Combobox
            id="map-supplier"
            name="supplierId"
            required
            compact
            defaultValue={suppliers.length === 1 ? suppliers[0]!.id : ""}
            options={suppliers.map((sp) => ({ value: sp.id, label: `${sp.code} — ${sp.name}` }))}
            placeholder={t("cms.combobox.search")}
            emptyText={t("cms.combobox.empty")}
            clearLabel={t("cms.combobox.clear")}
          />
        </div>
        <div>
          <label htmlFor="map-code" className="mb-1 block text-[12px] text-fog">
            {fieldLabel("skuSupplier.supplierCode", locale)}
          </label>
          <input
            id="map-code"
            name="supplierCode"
            type="text"
            required
            placeholder="AL-DM-86"
            className="h-10 w-full border border-steel bg-graphite px-3 font-mono text-[13px] text-bone"
          />
        </div>
        <div>
          <label htmlFor="map-cost" className="mb-1 block text-[12px] text-fog">
            {fieldLabel("skuSupplier.costPrice", locale)}
          </label>
          <input
            id="map-cost"
            name="costPrice"
            inputMode="numeric"
            autoComplete="off"
            required
            defaultValue={groupDigits("20000", sep)}
            onInput={(e) => {
              e.currentTarget.value = groupDigits(e.currentTarget.value, sep);
            }}
            className="num h-10 w-full border border-steel bg-graphite px-3 text-right text-[13px] text-bone"
          />
        </div>
        <div>
          <label htmlFor="map-prio" className="mb-1 block text-[12px] text-fog">
            {fieldLabel("skuSupplier.priority", locale)}
          </label>
          <div className="flex gap-2">
            <input
              id="map-prio"
              name="priority"
              type="number"
              min={1}
              max={20}
              required
              defaultValue={2}
              className="num h-10 w-20 border border-steel bg-graphite px-2.5 text-[13px] text-bone"
            />
            <input type="hidden" name="active" value="on" />
            <Button
              type="submit"
              size="sm"
              loading={pending}
              loadingLabel={t("cms.form.saving")}
              className="h-10 flex-1"
            >
              <Plus size={14} aria-hidden="true" />
              {t("cms.form.save")}
            </Button>
          </div>
        </div>
      </div>
      {state.status === "saved" ? (
        <p className="mt-2.5 text-[13px] text-volt">{t("cms.form.saved")}</p>
      ) : null}
      {state.status === "error" ? (
        <p className="mt-2.5 text-[13px] text-peach">{t("cms.order.actions.actionFailed")}</p>
      ) : null}
    </form>
  );
}
