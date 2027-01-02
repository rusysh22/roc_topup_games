import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { CmsPage, PageHeader } from "@/components/cms/page";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { actorWith } from "@/server/cms-auth";
import { listCmsManualTasks } from "@/server/cms/fulfillment-actions";
import { can } from "@/server/policy";
import { mediaUrl } from "@/server/storage";

import { moveManualTaskAction } from "./actions";
import { ManualKanban } from "./kanban";

function formatAccount(json: unknown): string {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return "";
  return Object.values(json)
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .join(" / ");
}

export default async function ManualQueuePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "orders.view");
  if (!actor) return <Forbidden locale={locale} />;
  const t = createTranslator(locale);
  const rows = await listCmsManualTasks(actor);

  return (
    <CmsPage>
      <PageHeader title={t("cms.items.ordersManual")} intro={t("cms.intro.ordersManual")} />
      <ManualKanban
        locale={locale}
        canRetry={can(actor.role, "orders.retry")}
        canMarkSuccess={can(actor.role, "orders.markSuccess")}
        onMove={moveManualTaskAction.bind(null, locale)}
        tasks={rows.map((r) => ({
          id: r.id,
          orderId: r.orderId,
          invoice: r.invoice,
          status: r.status,
          notes: r.notes,
          proofKey: r.proofKey,
          proofUrl: r.proofKey ? (mediaUrl(r.proofKey) ?? null) : null,
          slaDueAt: r.slaDueAt,
          isOverdue: r.isOverdue,
          isWarning: r.isWarning,
          queuePosition: r.queuePosition,
          assigneeName: r.assignee?.name ?? "",
          gameName: locale === "en" ? r.gameNameEn : r.gameName,
          skuName: locale === "en" ? r.skuNameEn : r.skuName,
          qty: r.qty,
          accountSummary:
            formatAccount(r.accountData) ||
            (r.loginViaWhatsapp ? t("cms.customer.gameLoginNote") : ""),
          nickname: r.nickname,
        }))}
      />
    </CmsPage>
  );
}
