import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveSkuAction } from "../actions";
import { skuFormOptions } from "../options";
import { emptySku } from "../sku-fields";
import { SkuWizard } from "../sku-wizard";

export default async function NewSkuPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ game?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await actorWith(locale, "catalog.manage"))) return <Forbidden locale={locale} />;
  const { game } = await searchParams;
  const options = await skuFormOptions();
  const values = emptySku(options.games.some((g) => g.value === game) ? game : "");
  values.supplierId = options.suppliers[0]?.value ?? null;
  return (
    <SkuWizard
      locale={locale}
      values={values}
      options={options}
      action={saveSkuAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/catalog/skus")}
    />
  );
}
