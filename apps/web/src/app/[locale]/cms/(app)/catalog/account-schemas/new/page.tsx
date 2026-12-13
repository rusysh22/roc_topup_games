import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { AccountSchemaForm } from "../account-schema-form";
import { saveAccountSchemaAction } from "../actions";

export default async function NewAccountSchemaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await actorWith(locale, "catalog.manage"))) return <Forbidden locale={locale} />;
  return (
    <AccountSchemaForm
      locale={locale}
      values={null}
      action={saveAccountSchemaAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/catalog/account-schemas")}
    />
  );
}
