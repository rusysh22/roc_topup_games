import { ExternalLink, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { getGame } from "@/server/catalog/games";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";
import { mediaUrl } from "@/server/storage";

import { saveGameAction } from "../actions";
import { GameForm } from "../game-form";
import { gameFormOptions } from "../options";

const BASE = "/cms/catalog/games";

export default async function GamePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "catalog.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getGame(actor, id);
  if (!row) notFound();
  const t = createTranslator(locale);
  const [history, ids, options, skuCount] = await Promise.all([
    recordHistory(actor, "Game", id),
    db.game.findMany({ select: { id: true }, orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }] }),
    gameFormOptions(),
    db.sku.count({ where: { gameId: id } }),
  ]);

  return (
    <GameForm
      locale={locale}
      values={row}
      coverUrl={mediaUrl(row.coverKey)}
      iconUrl={mediaUrl(row.iconKey)}
      {...options}
      action={saveGameAction.bind(null, id, locale)}
      backHref={localePath(locale, BASE)}
      pager={neighbors(
        ids.map((r) => r.id),
        id,
        locale,
        BASE,
      )}
      history={<RecordHistory locale={locale} rows={history} />}
      headerNote={
        <div className="flex flex-wrap items-center gap-4 text-[13px]">
          <Link
            href={localePath(locale, `/cms/catalog/skus?f_game=${id}`)}
            className="text-fog underline-offset-4 hover:text-bone hover:underline"
          >
            {t("cms.game.skuCount", { count: skuCount })}
          </Link>
          <Link
            href={localePath(locale, `/cms/catalog/skus/new?game=${id}`)}
            className="inline-flex items-center gap-1 text-volt underline-offset-4 hover:underline"
          >
            <Plus size={14} aria-hidden="true" />
            {t("cms.sku.wizardTitle")}
          </Link>
          {row.status === "ACTIVE" ? (
            <Link
              href={localePath(locale, `/topup/${row.slug}`)}
              target="_blank"
              className="inline-flex items-center gap-1 text-fog hover:text-bone"
            >
              <ExternalLink size={14} aria-hidden="true" />
              {t("cms.storefront")}
            </Link>
          ) : null}
        </div>
      }
    />
  );
}
