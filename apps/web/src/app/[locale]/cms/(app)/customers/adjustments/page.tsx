import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { codeLabel } from "@/i18n/codes";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { requireActor } from "@/server/cms-auth";
import { listCmsWalletAdjustments } from "@/server/cms/customers";
import { can } from "@/server/policy";

import { AdjustmentsTable } from "./adjustments-table";

export default async function CmsWalletAdjustmentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await requireActor(locale);
  const canReq = can(actor.role, "wallet.adjust.request");
  const canApp = can(actor.role, "wallet.adjust.approve");
  if (!canReq && !canApp) return <Forbidden locale={locale} />;

  const lp = readListParams(await searchParams);
  const result = await listCmsWalletAdjustments(actor, lp);

  return (
    <AdjustmentsTable
      locale={locale}
      actorId={actor.id}
      canApprove={canApp}
      rows={result.rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: r.user.name,
        userEmail: r.user.email,
        amount: r.amount.toString(),
        reason: r.reason,
        status: r.status,
        requestedById: r.requestedById,
        requestedByName: `${r.requestedBy.name} (${codeLabel("cmsRole", r.requestedBy.role, locale)})`,
        reviewedByName: r.reviewedBy ? r.reviewedBy.name : "",
        reviewNote: r.reviewNote,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
