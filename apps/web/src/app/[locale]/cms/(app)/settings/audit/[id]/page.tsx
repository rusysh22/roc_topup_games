import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { BackLink, CmsPage, DetailList, PageHeader, Panel } from "@/components/cms/page";
import { buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import { codeLabel } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { formatDateTimeWib } from "@/lib/format";
import { localePath } from "@/lib/routes";
import { getAuditEntry } from "@/server/audit-log";
import { actorWith } from "@/server/cms-auth";

const ENTITY_PATH: Record<string, string> = {
  Category: "/cms/catalog/categories",
  Game: "/cms/catalog/games",
  SkuGroup: "/cms/catalog/sku-groups",
  Sku: "/cms/catalog/skus",
  AccountSchema: "/cms/catalog/account-schemas",
  Banner: "/cms/promotions/banners",
  PromoCode: "/cms/promotions/promos",
  Announcement: "/cms/promotions/announcements",
  CmsPage: "/cms/content/pages",
  Faq: "/cms/content/faqs",
  NotificationTemplate: "/cms/content/notifications",
  Review: "/cms/reviews",
  Order: "/cms/orders",
  PaymentMethod: "/cms/payments/methods",
  Supplier: "/cms/suppliers",
  User: "/cms/customers",
  CmsUser: "/cms/settings/users",
  BlacklistEntry: "/cms/customers/blacklist",
};

function formatSnapshot(val: unknown): string {
  if (val === null || val === undefined) return "—";
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

export default async function AuditDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "audit.view");
  if (!actor) return <Forbidden locale={locale} />;

  const row = await getAuditEntry(actor, id);
  if (!row) notFound();
  const t = createTranslator(locale);
  const targetBase = ENTITY_PATH[row.entity];

  return (
    <CmsPage width="detail">
      <div className="border-b border-steel pb-4">
        <BackLink href={localePath(locale, "/cms/settings/audit")}>{t("cms.form.back")}</BackLink>
        <PageHeader
          title={`${codeLabel("auditEntity", row.entity, locale)} · ${codeLabel("auditAction", row.action, locale)}`}
          intro={formatDateTimeWib(row.createdAt)}
          actions={
            targetBase && row.entityId ? (
              <Link
                href={localePath(locale, `${targetBase}/${row.entityId}`)}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                <ExternalLink size={14} aria-hidden="true" />
                {t("cms.auditDetail.openRecord")}
              </Link>
            ) : null
          }
        />
      </div>

      <Panel>
        <DetailList
          items={[
            { label: t("cms.auditDetail.timestamp"), value: formatDateTimeWib(row.createdAt) },
            { label: t("cms.auditDetail.actor"), value: row.actorName || "—" },
            { label: t("cms.auditDetail.ip"), value: row.ip || "—", mono: true },
            { label: t("cms.auditDetail.entityId"), value: row.entityId || "—", mono: true },
            { label: t("cms.auditDetail.logId"), value: row.id, mono: true },
            { label: t("cms.auditDetail.reason"), value: row.reason || "—" },
          ]}
        />
      </Panel>

      <div className="grid gap-4 min-[1180px]:grid-cols-2">
        {(
          [
            ["before", t("cms.auditDetail.before"), row.before],
            ["after", t("cms.auditDetail.after"), row.after],
          ] as const
        ).map(([key, title, value]) => (
          <Panel key={key} title={title}>
            <pre
              tabIndex={0}
              className="max-h-[420px] overflow-auto border border-steel bg-void p-3 font-mono text-[12px] leading-5 [overflow-wrap:anywhere] whitespace-pre-wrap text-bone"
            >
              {formatSnapshot(value)}
            </pre>
          </Panel>
        ))}
      </div>
    </CmsPage>
  );
}
