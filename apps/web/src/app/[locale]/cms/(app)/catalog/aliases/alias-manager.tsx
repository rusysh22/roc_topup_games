"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useTransition } from "react";

import { Combobox } from "@/components/cms/combobox";
import { inputCls } from "@/components/cms/control";
import { DataTable } from "@/components/cms/data-table";
import { errorText } from "@/components/cms/form-page";
import { INITIAL_FORM_STATE, type FormState } from "@/components/cms/form-state";
import { CmsPage, LabeledField, PageHeader } from "@/components/cms/page";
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
    <CmsPage>
      <div className="max-w-[960px] space-y-4">
        <PageHeader title={t("cms.items.aliases")} intro={t("cms.intro.aliases")} />

        <form
          action={formAction}
          className="flex flex-wrap items-end gap-x-4 gap-y-5 border border-steel bg-carbon p-5 max-[600px]:p-4"
        >
          <LabeledField
            label={fieldLabel("searchAlias.gameId", locale)}
            htmlFor="al-game"
            required
            className="flex-1 basis-[240px]"
          >
            <Combobox
              id="al-game"
              name="gameId"
              required
              options={games.map((g) => ({ value: g.id, label: g.nameId }))}
              placeholder={t("cms.combobox.search")}
              emptyText={t("cms.combobox.empty")}
              clearLabel={t("cms.combobox.clear")}
            />
          </LabeledField>
          <LabeledField
            label={fieldLabel("searchAlias.alias", locale)}
            htmlFor="al-text"
            required
            className="flex-1 basis-[200px]"
          >
            <input
              id="al-text"
              name="alias"
              type="text"
              required
              placeholder={t("cms.aliases.aliasPlaceholder")}
              className={inputCls(state.status === "error", "h-11")}
            />
          </LabeledField>
          <Button
            type="submit"
            loading={pending}
            loadingLabel={t("cms.form.saving")}
            className="max-[600px]:w-full"
          >
            {t("cms.aliases.addBtn")}
          </Button>
          {state.status === "error" ? (
            <p role="alert" className="w-full text-[13px] text-peach">
              {errorText(locale, state.errors.alias ?? state.errors.gameId ?? "invalid")}
            </p>
          ) : null}
        </form>

        <DataTable
          label={t("cms.items.aliases")}
          rows={aliases}
          rowKey={(r) => r.id}
          empty={t("cms.list.emptyTitle")}
          columns={[
            {
              key: "alias",
              label: fieldLabel("searchAlias.alias", locale),
              cell: (r) => <span className="font-semibold text-volt">{r.alias}</span>,
            },
            {
              key: "game",
              label: fieldLabel("searchAlias.gameId", locale),
              wrap: true,
              cell: (r) => r.game.nameId,
            },
            {
              key: "actions",
              label: t("cms.customer.actions"),
              align: "right",
              cell: (r) => (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={removing}
                  onClick={() => startTransition(() => deleteAliasAction(locale, r.id))}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  {t("cms.aliases.removeBtn")}
                </Button>
              ),
            },
          ]}
        />
      </div>
    </CmsPage>
  );
}
