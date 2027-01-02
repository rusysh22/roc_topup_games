"use client";

import { Plus } from "lucide-react";
import { useActionState } from "react";

import { Combobox } from "@/components/cms/combobox";
import { inputCls } from "@/components/cms/control";
import { MoneyBox } from "@/components/cms/fields";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { LabeledField } from "@/components/cms/page";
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
      className="border border-steel bg-carbon p-5 max-[600px]:p-4"
    >
      <div className="mb-4">
        <h2 className="t-h3">{t("cms.skuSuppliers.formTitle")}</h2>
        <p className="mt-1 text-[13px] text-fog">{t("cms.skuSuppliers.priorityHint")}</p>
      </div>
      <div className="grid max-w-[960px] grid-cols-2 gap-x-6 gap-y-5 max-[760px]:grid-cols-1">
        <LabeledField label={fieldLabel("skuSupplier.skuId", locale)} htmlFor="map-sku" required>
          <Combobox
            id="map-sku"
            name="skuId"
            required
            options={skus.map((s) => ({
              value: s.id,
              label: `${s.code} · ${s.game.nameId} — ${s.nameId}`,
            }))}
            placeholder={t("cms.combobox.search")}
            emptyText={t("cms.combobox.empty")}
            clearLabel={t("cms.combobox.clear")}
          />
        </LabeledField>
        <LabeledField
          label={fieldLabel("skuSupplier.supplierId", locale)}
          htmlFor="map-supplier"
          required
          width="select"
        >
          <Combobox
            id="map-supplier"
            name="supplierId"
            required
            defaultValue={suppliers.length === 1 ? suppliers[0]!.id : ""}
            options={suppliers.map((sp) => ({ value: sp.id, label: `${sp.code} — ${sp.name}` }))}
            placeholder={t("cms.combobox.search")}
            emptyText={t("cms.combobox.empty")}
            clearLabel={t("cms.combobox.clear")}
          />
        </LabeledField>
        <LabeledField
          label={fieldLabel("skuSupplier.supplierCode", locale)}
          htmlFor="map-code"
          required
          width="select"
        >
          <input
            id="map-code"
            name="supplierCode"
            type="text"
            required
            placeholder="AL-DM-86"
            className={inputCls(false, "h-11 font-mono")}
          />
        </LabeledField>
        <div className="grid grid-cols-2 gap-4">
          <LabeledField
            label={fieldLabel("skuSupplier.costPrice", locale)}
            htmlFor="map-cost"
            required
          >
            <MoneyBox id="map-cost" name="costPrice" sep={sep} defaultValue={20000n} />
          </LabeledField>
          <LabeledField
            label={fieldLabel("skuSupplier.priority", locale)}
            htmlFor="map-prio"
            required
          >
            <input
              id="map-prio"
              name="priority"
              type="number"
              min={1}
              max={20}
              required
              defaultValue={2}
              className={inputCls(false, "num h-11")}
            />
          </LabeledField>
        </div>
      </div>
      <input type="hidden" name="active" value="on" />
      <Button
        type="submit"
        loading={pending}
        loadingLabel={t("cms.form.saving")}
        className="mt-5 max-[600px]:w-full"
      >
        <Plus size={16} aria-hidden="true" />
        {t("cms.form.save")}
      </Button>
      {state.status === "saved" ? (
        <p className="mt-2.5 text-[13px] text-volt">{t("cms.form.saved")}</p>
      ) : null}
      {state.status === "error" ? (
        <p className="mt-2.5 text-[13px] text-peach">{t("cms.order.actions.actionFailed")}</p>
      ) : null}
    </form>
  );
}
