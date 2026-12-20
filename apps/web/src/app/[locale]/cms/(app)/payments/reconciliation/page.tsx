import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { actorWith } from "@/server/cms-auth";
import { runDailyReconciliation } from "@/server/cms/reconciliation";

import { ReconWizard } from "./recon-wizard";

export const dynamic = "force-dynamic";

export default async function ReconciliationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "reports.view");
  if (!actor) return <Forbidden locale={locale} />;

  const sp = await searchParams;
  const date = typeof sp.date === "string" ? sp.date : undefined;
  const res = await runDailyReconciliation(actor, { date });

  return (
    <ReconWizard
      locale={locale}
      initial={{
        date: res.date,
        summary: res.summary,
        rows: res.rows.map((r) => ({
          ...r,
          gatewayAmount: r.gatewayAmount !== null ? r.gatewayAmount.toString() : null,
          orderTotal: r.orderTotal !== null ? r.orderTotal.toString() : null,
        })),
        lastRun: res.lastRun
          ? {
              reviewedAt: res.lastRun.reviewedAt.toISOString(),
              reviewedByName: res.lastRun.reviewedBy?.name ?? "—",
              notes: res.lastRun.notes,
            }
          : null,
      }}
    />
  );
}
