import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatInteger } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { listAccountSchemas } from "@/server/catalog/account-schemas";
import { actorWith } from "@/server/cms-auth";

const BASE = "/cms/catalog/account-schemas";

export default async function AccountSchemasPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "catalog.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listAccountSchemas(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.accountSchemas")}
      intro={t("cms.intro.accountSchemas")}
      basePath={localePath(locale, BASE)}
      params={lp}
      result={result}
      newHref={localePath(locale, `${BASE}/new`)}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.name}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      columns={[
        { field: "accountSchema.name", cell: (r) => r.name },
        {
          field: "accountSchema.fieldCount",
          align: "right",
          cell: (r) => formatInteger(r.fieldCount, locale),
        },
        {
          field: "accountSchema.gameCount",
          align: "right",
          cell: (r) => formatInteger(r._count.games, locale),
        },
      ]}
    />
  );
}
