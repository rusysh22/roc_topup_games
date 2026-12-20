import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveCmsPageAction } from "../actions";
import { CmsPageForm } from "../page-form";

export default async function NewCmsPagePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "content.manage");
  if (!actor) return <Forbidden locale={locale} />;

  return (
    <CmsPageForm
      locale={locale}
      values={null}
      action={saveCmsPageAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/content/pages")}
    />
  );
}
