import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { actorWith } from "@/server/cms-auth";
import { listCmsResellerApps } from "@/server/cms/customers";

import { ResellerReviewTable } from "./reseller-review";

export default async function CmsResellerAppsPage({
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

  const lp = readListParams(await searchParams);
  const result = await listCmsResellerApps(actor, lp);

  return (
    <ResellerReviewTable
      locale={locale}
      rows={result.rows.map((r) => ({
        id: r.id,
        userId: r.userId,
        userName: r.user.name,
        userEmail: r.user.email,
        userTier: r.user.tier,
        mode: r.mode === "MANUAL" ? "MANUAL" : "FEE",
        feeAmount: r.feeAmount.toString(),
        status: r.status,
        invoice: r.invoice,
        note: r.note,
        reviewNote: r.reviewNote,
        reviewedByName: r.reviewedBy?.name ?? "",
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
