import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { readListParams } from "@/lib/cms-url";
import { actorWith } from "@/server/cms-auth";

import { OrdersListView } from "./orders-list";

export default async function OrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "orders.view");
  if (!actor) return <Forbidden locale={locale} />;
  const lp = readListParams(await searchParams);

  return <OrdersListView locale={locale} actor={actor} lp={lp} needsActionOnly={false} />;
}
