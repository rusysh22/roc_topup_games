"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useTransition } from "react";

import { Combobox } from "@/components/cms/combobox";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { Button } from "@/components/ui/button";
import { createTranslator, type Locale } from "@/i18n";
import { fieldLabel } from "@/i18n/fields";

import { deleteAliasAction } from "./actions";

export function AliasManager({
  locale,
  games,
  aliases,
  addAction,
}: {
  locale: Locale;
  games: { id: string; nameId: string }[];
  aliases: { id: string; alias: string; game: { id: string; slug: string; nameId: string } }[];
  addAction: (state: FormState, fd: FormData) => Promise<FormState>;
}) {
  const t = createTranslator(locale);
  const [state, formAction, pending] = useActionState(addAction, INITIAL_FORM_STATE);
  const [removing, startTransition] = useTransition();

  return (
    <main className="px-6 py-5 max-[600px]:px-3">
      <div className="mb-5">
        <h1 className="t-h2">{t("cms.items.aliases")}</h1>
        <p className="mt-1 text-[13.5px] text-fog">{t("cms.intro.aliases")}</p>
      </div>

      <form
        action={formAction}
        className="mb-6 flex max-w-2xl flex-wrap items-end gap-3 border border-steel bg-carbon p-4"
      >
        <div className="min-w-[200px] flex-1">
          <label htmlFor="al-game" className="mb-1.5 block text-[12px] font-medium text-fog">
            {fieldLabel("searchAlias.gameId", locale)}
          </label>
          <Combobox
            id="al-game"
            name="gameId"
            required
            compact
            options={games.map((g) => ({ value: g.id, label: g.nameId }))}
            placeholder={t("cms.combobox.search")}
            emptyText={t("cms.combobox.empty")}
            clearLabel={t("cms.combobox.clear")}
          />
        </div>

        <div className="min-w-[180px] flex-1">
          <label htmlFor="al-text" className="mb-1.5 block text-[12px] font-medium text-fog">
            {fieldLabel("searchAlias.alias", locale)}
          </label>
          <input
            id="al-text"
            name="alias"
            type="text"
            required
            placeholder={t("cms.aliases.aliasPlaceholder")}
            className="h-10 w-full border border-steel bg-graphite px-3 font-mono text-[14px] text-bone placeholder:text-ash"
          />
        </div>

        <Button type="submit" size="sm" loading={pending} loadingLabel={t("cms.form.saving")}>
          {t("cms.aliases.addBtn")}
        </Button>

        {state.status === "error" && state.errors.alias ? (
          <p className="w-full text-[13px] text-peach">{state.errors.alias}</p>
        ) : null}
      </form>

      <div className="max-w-2xl border border-steel bg-carbon">
        <table className="w-full text-left text-[14px]">
          <thead className="border-b border-steel bg-graphite text-[12px] text-fog">
            <tr>
              <th className="px-4 py-2.5 font-semibold">
                {fieldLabel("searchAlias.alias", locale)}
              </th>
              <th className="px-4 py-2.5 font-semibold">
                {fieldLabel("searchAlias.gameId", locale)}
              </th>
              <th className="px-4 py-2.5 text-right font-semibold">{t("cms.customer.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel">
            {aliases.map((row) => (
              <tr key={row.id}>
                <td className="px-4 py-2.5 font-mono font-bold text-volt">{row.alias}</td>
                <td className="px-4 py-2.5">{row.game.nameId}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    disabled={removing}
                    onClick={() => startTransition(() => deleteAliasAction(locale, row.id))}
                    className="inline-flex items-center gap-1 border border-steel px-2.5 py-1 text-[12px] text-fog transition-colors hover:border-peach hover:text-peach"
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    <span>{t("cms.aliases.removeBtn")}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
