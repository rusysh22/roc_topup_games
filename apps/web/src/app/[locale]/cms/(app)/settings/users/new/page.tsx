import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";

import { saveCmsUserAction } from "../actions";
import { CmsUserForm } from "../cms-user-form";

export default async function NewCmsUserPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await actorWith(locale, "cms.users.manage"))) return <Forbidden locale={locale} />;
  return (
    <CmsUserForm
      locale={locale}
      values={null}
      action={saveCmsUserAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/settings/users")}
    />
  );
}
