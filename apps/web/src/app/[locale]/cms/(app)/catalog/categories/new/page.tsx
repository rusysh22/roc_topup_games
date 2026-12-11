import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveCategoryAction } from "../actions";
import { CategoryForm } from "../category-form";

export default async function NewCategoryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await actorWith(locale, "catalog.manage"))) return <Forbidden locale={locale} />;
  return (
    <CategoryForm
      locale={locale}
      values={null}
      action={saveCategoryAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/catalog/categories")}
    />
  );
}
