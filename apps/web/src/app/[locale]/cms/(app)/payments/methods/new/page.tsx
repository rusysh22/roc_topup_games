import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { savePaymentMethodAction } from "../actions";
import { PaymentMethodForm } from "../method-form";

const BASE = "/cms/payments/methods";

export default async function NewPaymentMethodPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "suppliers.manage");
  if (!actor) return <Forbidden locale={locale} />;

  return (
    <PaymentMethodForm
      locale={locale}
      values={null}
      action={savePaymentMethodAction.bind(null, null, locale)}
      backHref={localePath(locale, BASE)}
    />
  );
}
