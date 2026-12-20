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
import { listAudit } from "@/server/audit-log";
import { actorWith } from "@/server/cms-auth";

const BASE = "/cms/settings/audit";

/** Log audit — hanya baca (tabel append-only, 05 §3). Baris membuka detail snapshot JSON. */
export default async function AuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "audit.view");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const lp = readListParams(await searchParams);
  const result = await listAudit(actor, lp);

  return (
    <ListPage
      locale={locale}
      title={t("cms.items.audit")}
      intro={t("cms.intro.audit")}
      basePath={localePath(locale, BASE)}
      params={lp}
      exportHref={`/api/cms/export/audit?locale=${locale}`}
      result={result}
      rowKey={(r) => r.id}
      rowLabel={(r) => `${r.action} ${r.entity} ${r.entityId}`}
      rowHref={(r) => localePath(locale, `${BASE}/${r.id}`)}
      facets={[
        { key: "entity", field: "audit.entity", options: codeOptions("auditEntity", locale) },
        { key: "action", field: "audit.action", options: codeOptions("auditAction", locale) },
      ]}
      columns={[
        {
          field: "audit.createdAt",
          cell: (r) => (
            <time dateTime={r.createdAt.toISOString()}>{formatDateTimeWib(r.createdAt)}</time>
          ),
        },
        { field: "audit.actorName", cell: (r) => r.actorName || "—" },
        {
          field: "audit.action",
          cell: (r) => <CodeLabel domain="auditAction" code={r.action} locale={locale} />,
        },
        {
          field: "audit.entity",
          cell: (r) => <CodeLabel domain="auditEntity" code={r.entity} locale={locale} />,
        },
        {
          field: "audit.entityId",
          cell: (r) => <span className="font-mono text-[12px] text-fog">{r.entityId}</span>,
        },
        {
          field: "audit.reason",
          cell: (r) =>
            r.reason ? (
              <span className="line-clamp-1 max-w-[240px] text-fog">{r.reason}</span>
            ) : (
              "—"
            ),
        },
      ]}
    />
  );
}
