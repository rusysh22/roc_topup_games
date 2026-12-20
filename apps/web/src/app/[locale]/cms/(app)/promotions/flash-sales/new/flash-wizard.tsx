"use client";

import type { Route } from "next";

import { DateTimeInput, MoneyInput, SelectInput, TextInput, Toggle } from "@/components/cms/fields";
import { FormSection, FormTab } from "@/components/cms/form-page";
import type { FormState } from "@/components/cms/form-state";
import { Wizard } from "@/components/cms/wizard";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { fieldLabel } from "@/i18n/fields";
import { formatMoney } from "@/lib/format";

export type FlashSkuOption = {
  value: string;
  label: string;
  normalPrice: string;
};

export function FlashSaleWizard({
  locale,
  skuOptions,
  defaultStartsAt,
  defaultEndsAt,
  action,
  backHref,
}: {
  locale: Locale;
  skuOptions: FlashSkuOption[];
  defaultStartsAt: string;
  defaultEndsAt: string;
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  backHref: Route;
}) {
  const t = createTranslator(locale);

  const steps = [
    { id: "pick", label: t("cms.flashWizard.steps.pickSku") },
    { id: "pricing", label: t("cms.flashWizard.steps.pricing") },
    { id: "summary", label: t("cms.flashWizard.steps.summary") },
  ] as const;

  return (
    <Wizard
      locale={locale}
      title={t("cms.flashWizard.title")}
      steps={steps}
      backHref={backHref}
      action={action}
      summary={(fd) => {
        const skuId = String(fd.get("skuId") ?? "");
        const picked = skuOptions.find((o) => o.value === skuId);
        const title = String(fd.get("title") ?? "—");
        const priceDigits = String(fd.get("price") ?? "").replace(/\D/g, "");
        const priceVal = priceDigits ? BigInt(priceDigits) : 0n;
        const quota = String(fd.get("quota") ?? "—");
        const startsAt = String(fd.get("startsAt") ?? "—");
        const endsAt = String(fd.get("endsAt") ?? "—");
        const allowPromo = fd.get("allowPromo") ? t("cms.list.yes") : t("cms.list.no");
        const active = fd.get("active") ? t("cms.list.yes") : t("cms.list.no");

        const rows = [
          { label: fieldLabel("flashSale.title", locale), value: title },
          { label: fieldLabel("flashSale.skuId", locale), value: picked?.label ?? (skuId || "—") },
          { label: fieldLabel("flashSale.price", locale), value: formatMoney(priceVal, locale) },
          { label: fieldLabel("flashSale.quota", locale), value: quota },
          { label: fieldLabel("flashSale.startsAt", locale), value: startsAt },
          { label: fieldLabel("flashSale.endsAt", locale), value: endsAt },
          { label: fieldLabel("flashSale.allowPromo", locale), value: allowPromo },
          { label: fieldLabel("flashSale.active", locale), value: active },
        ];

        return (
          <dl className="divide-y divide-steel border border-steel bg-graphite text-[14px]">
            {rows.map((r) => (
              <div key={r.label} className="flex justify-between gap-4 px-4 py-2.5">
                <dt className="text-fog">{r.label}</dt>
                <dd className="text-right font-semibold">{r.value}</dd>
              </div>
            ))}
          </dl>
        );
      }}
    >
      <FormTab id="pick">
        <FormSection title={t("cms.flashWizard.steps.pickSku")}>
          <TextInput field="flashSale.title" name="title" required />
          <SelectInput
            field="flashSale.skuId"
            name="skuId"
            options={skuOptions.map(({ value, label }) => ({ value, label }))}
            required
          />
        </FormSection>
      </FormTab>

      <FormTab id="pricing">
        <FormSection title={t("cms.flashWizard.steps.pricing")}>
          <MoneyInput field="flashSale.price" name="price" required />
          <TextInput
            field="flashSale.quota"
            name="quota"
            type="number"
            inputMode="numeric"
            defaultValue={10}
            required
          />
          <DateTimeInput
            field="flashSale.startsAt"
            name="startsAt"
            defaultValue={defaultStartsAt}
          />
          <DateTimeInput field="flashSale.endsAt" name="endsAt" defaultValue={defaultEndsAt} />
          <Toggle field="flashSale.allowPromo" name="allowPromo" />
          <Toggle field="flashSale.active" name="active" defaultChecked />
        </FormSection>
      </FormTab>
    </Wizard>
  );
}
