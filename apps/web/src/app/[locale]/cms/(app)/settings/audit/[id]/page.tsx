import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CodeLabel } from "@/components/cms/code-label";
import { Forbidden } from "@/components/cms/forbidden";
import { buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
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
    <div className="min-w-0 px-6 py-5 max-[600px]:px-3">
      <div className="flex flex-wrap items-center gap-3 border-b border-steel pb-4">
        <Link
          href={localePath(locale, "/cms/settings/audit")}
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          {t("cms.form.back")}
        </Link>
        <h1 className="min-w-0 break-all font-mono text-[18px] font-semibold">{row.id}</h1>
        <CodeLabel domain="auditAction" code={row.action} locale={locale} />
        <CodeLabel domain="auditEntity" code={row.entity} locale={locale} />
        {targetBase && row.entityId ? (
          <Link
            href={localePath(locale, `${targetBase}/${row.entityId}`)}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            <ExternalLink size={14} aria-hidden="true" />
            {t("cms.auditDetail.openRecord")}
          </Link>
        ) : null}
      </div>

      <dl className="mt-5 grid gap-4 border border-steel bg-carbon p-5 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="t-micro text-fog">{t("cms.auditDetail.timestamp")}</dt>
          <dd className="mt-1 text-[14px]">{formatDateTimeWib(row.createdAt)}</dd>
        </div>
        <div>
          <dt className="t-micro text-fog">{t("cms.auditDetail.actor")}</dt>
          <dd className="mt-1 text-[14px]">{row.actorName || "—"}</dd>
        </div>
        <div>
          <dt className="t-micro text-fog">{t("cms.auditDetail.ip")}</dt>
          <dd className="mt-1 font-mono text-[13px]">{row.ip || "—"}</dd>
        </div>
        <div className="min-w-0">
          <dt className="t-micro text-fog">{t("cms.auditDetail.entityId")}</dt>
          <dd className="mt-1 break-all font-mono text-[13px]">{row.entityId || "—"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="t-micro text-fog">{t("cms.auditDetail.reason")}</dt>
          <dd className="mt-1 text-[14px]">{row.reason || "—"}</dd>
        </div>
      </dl>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 border border-steel bg-carbon p-4">
          <h2 className="t-micro text-fog">{t("cms.auditDetail.before")}</h2>
          <pre
            tabIndex={0}
            className="mt-3 max-h-[380px] overflow-auto border border-steel bg-void p-3 font-mono text-[12px] leading-5 text-bone"
          >
            {formatSnapshot(row.before)}
          </pre>
        </section>
        <section className="min-w-0 border border-steel bg-carbon p-4">
          <h2 className="t-micro text-volt">{t("cms.auditDetail.after")}</h2>
          <pre
            tabIndex={0}
            className="mt-3 max-h-[380px] overflow-auto border border-steel bg-void p-3 font-mono text-[12px] leading-5 text-bone"
          >
            {formatSnapshot(row.after)}
          </pre>
        </section>
      </div>
    </div>
  );
}
