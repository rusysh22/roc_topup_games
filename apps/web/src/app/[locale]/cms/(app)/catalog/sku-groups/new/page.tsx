import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";

import { saveSkuGroupAction } from "../actions";
import { SkuGroupForm } from "../sku-group-form";

export default async function NewSkuGroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ game?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  if (!(await actorWith(locale, "catalog.manage"))) return <Forbidden locale={locale} />;
  const { game } = await searchParams;
  const games = await db.game.findMany({
    select: { id: true, nameId: true, slug: true },
    orderBy: { nameId: "asc" },
  });
  return (
    <SkuGroupForm
      locale={locale}
      values={null}
      defaultGameId={game}
      games={games.map((g) => ({ value: g.id, label: g.nameId, hint: g.slug }))}
      action={saveSkuGroupAction.bind(null, null, locale)}
      backHref={localePath(locale, "/cms/catalog/sku-groups")}
    />
  );
}
