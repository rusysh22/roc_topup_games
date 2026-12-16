import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listCmsUsers } from "@/server/cms-users";

const BASE = "/cms/settings/users";

/** Pengaturan › Pengguna CMS (09 §5) — hanya Owner. */
export default async function CmsUsersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "cms.users.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listCmsUsers(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.cmsUsers")}
      intro={t("cms.intro.cmsUsers")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.name}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        { key: "role", field: "cmsUser.role", options: codeOptions("cmsRole", locale) },
        { key: "active", field: "cmsUser.active", options: codeOptions("active", locale) },
      ]}
      columns={[
        {
          field: "cmsUser.name",
          cell: (r) =>
            r.id === actor.id ? (
              <span>
                {r.name} <span className="text-fog">· {t("cms.cmsUser.you")}</span>
              </span>
            ) : (
              r.name
            ),
        },
        { field: "cmsUser.email", cell: (r) => <span className="break-all">{r.email}</span> },
        {
          field: "cmsUser.role",
          cell: (r) => <CodeLabel domain="cmsRole" code={r.role} locale={locale} />,
        },
        {
          field: "cmsUser.account",
          cell: (r) => (
            <CodeLabel domain="cmsAccount" code={r.userId ? "LINKED" : "INVITED"} locale={locale} />
          ),
        },
        {
          field: "cmsUser.twoFactor",
          cell: (r) => (
            <CodeLabel
              domain="twoFa"
              code={r.user?.twoFactorEnabled ? "on" : "off"}
              locale={locale}
            />
          ),
        },
        {
          field: "cmsUser.active",
          cell: (r) => <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />,
        },
      ]}
    />
  );
}
