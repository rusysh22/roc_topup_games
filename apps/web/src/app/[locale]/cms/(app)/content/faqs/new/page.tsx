import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveFaqAction } from "../actions";
import { FaqForm } from "../faq-form";

export default async function NewFaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;

  return (
    <FaqForm
      locale={locale}
      values={null}
      action={saveFaqAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/content/faqs")}
    />
  );
}
