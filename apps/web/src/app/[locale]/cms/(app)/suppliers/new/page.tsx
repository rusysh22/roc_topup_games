import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveSupplierAction } from "../actions";
import { SupplierForm } from "../supplier-form";

export default async function NewSupplierPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "suppliers.manage");
  if (!actor) return <Forbidden locale={locale} />;

  return (
    <SupplierForm
      locale={locale}
      values={null}
      action={saveSupplierAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/suppliers")}
    />
  );
}
