import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { ListPage } from "@/components/cms/list-page";
import { createTranslator } from "@/i18n";
import { codeOptions } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { formatDateTimeWib } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { listBlacklistEntries } from "@/server/cms/blacklist";

const BASE = "/cms/customers/blacklist";

export default async function BlacklistPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "fraud.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listBlacklistEntries(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.customersBlacklist")}
      intro={t("cms.intro.customersBlacklist")}
      basePath={localePath(locale, BASE)}
      params={lp}
      exportHref={`/api/cms/export/blacklist?locale=${locale}`}
      newHref={localePath(locale, `${BASE}/new`)}
      result={result}
      facets={[
        { key: "kind", field: "blacklist.kind", options: codeOptions("blacklistKind", locale) },
        { key: "active", field: "blacklist.active", options: codeOptions("active", locale) },
      ]}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.kind} ${r.value}`}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      columns={[
        {
          field: "blacklist.kind",
          cell: (r) => <CodeLabel domain="blacklistKind" code={r.kind} locale={locale} />,
        },
        {
          field: "blacklist.value",
          cell: (r) => <span className="font-mono font-semibold">{r.value}</span>,
        },
        {
          field: "blacklist.reason",
          cell: (r) => <span className="text-fog">{r.reason || "—"}</span>,
        },
        {
          field: "blacklist.active",
          cell: (r) => <CodeLabel domain="active" code={r.active ? "yes" : "no"} locale={locale} />,
        },
        {
          field: "audit.createdAt",
          cell: (r) => (
            <time dateTime={r.createdAt.toISOString()}>{formatDateTimeWib(r.createdAt)}</time>
          ),
        },
      ]}
    />
  );
}
