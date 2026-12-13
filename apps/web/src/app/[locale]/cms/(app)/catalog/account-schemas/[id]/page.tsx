import { notFound } from "next/navigation";

import { Forbidden } from "@/components/cms/forbidden";
import { RecordHistory } from "@/components/cms/record-history";
import { createTranslator } from "@/i18n";
import { isLocale } from "@/i18n/config";
import { localePath } from "@/lib/routes";
import { recordHistory } from "@/server/audit-log";
import { getAccountSchema } from "@/server/catalog/account-schemas";
import { neighbors } from "@/server/cms-actions";
import { actorWith } from "@/server/cms-auth";
import { db } from "@/server/db";

import { AccountSchemaForm } from "../account-schema-form";
import { saveAccountSchemaAction } from "../actions";

const BASE = "/cms/catalog/account-schemas";

export default async function AccountSchemaPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const actor = await actorWith(locale, "catalog.manage");
  if (!actor) return <Forbidden locale={locale} />;
  const row = await getAccountSchema(actor, id);
  if (!row) notFound();
  const t = createTranslator(locale);
  const [history, ids, usedBy] = await Promise.all([
    recordHistory(actor, "AccountSchema", id),
    db.accountSchema.findMany({ select: { id: true }, orderBy: { name: "asc" } }),
    db.game.count({ where: { accountSchemaId: id } }),
  ]);
  return (
    <AccountSchemaForm
      locale={locale}
      values={{ name: row.name, fields: row.fields }}
      action={saveAccountSchemaAction.bind(null, id, locale)}
      backHref={localePath(locale, BASE)}
      pager={neighbors(
        ids.map((r) => r.id),
        id,
        locale,
        BASE,
      )}
      history={<RecordHistory locale={locale} rows={history} />}
      headerNote={
        <p className="text-[13px] text-fog">{t("cms.accountSchema.usedBy", { count: usedBy })}</p>
      }
    />
  );
}
