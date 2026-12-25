"use client";

import { Gamepad2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import {
  addGameIdAction,
  deleteGameIdAction,
  renameGameIdAction,
  type AccountActionResult,
} from "@/app/[locale]/(store)/account/actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { createTranslator, type MessageKey } from "@/i18n";
import { contentLocale, type Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { usePrefersReducedMotion } from "@/lib/hooks";
import { localePath, toRoute } from "@/lib/routes";
import type { SaveableGame, SavedId } from "@/server/account/game-ids";

import { Thumb } from "./parts";

const COLLAPSE_MS = 220;
const LABEL_MAX = 40;

/**
 * ACC-04 — ID game tersimpan (maks 20), data asli dari server. Hapus = A3: baris collapse +
 * fade 220ms lalu toast "Urungkan" (menyimpan ulang nilai yang sama). Reduced motion: instan.
 */
export function SavedIds({
  locale,
  ids,
  games,
  max,
}: {
  locale: Locale;
  ids: SavedId[];
  games: SaveableGame[];
  max: number;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const reduced = usePrefersReducedMotion();
  const [leaving, setLeaving] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<SavedId | null>(null);
  const [, startTransition] = useTransition();

  const tr = (r: Extract<AccountActionResult, { ok: false }>) => t(r.error as MessageKey, r.vars);

  function remove(entry: SavedId) {
    setLeaving(entry.id);
    // Timer, bukan `transitionend`: reduced motion memendekkan transisi jadi 1ms (03_MEMORY).
    setTimeout(
      () => {
        startTransition(async () => {
          const res = await deleteGameIdAction(locale, entry.id);
          setLeaving(null);
          if (!res.ok) {
            toast({ tone: "error", title: tr(res) });
            return;
          }
          toast({
            tone: "info",
            title: t("account.gameIds.removed", { label: entry.label }),
            action: {
              label: t("account.gameIds.undo"),
              onClick: () => {
                startTransition(async () => {
                  const back = await addGameIdAction(locale, {
                    gameRef: entry.game.id,
                    label: entry.label,
                    values: entry.values,
                    nickname: entry.nickname,
                  });
                  toast(
                    back.ok
                      ? {
                          tone: "success",
                          title: t("account.gameIds.restored", { label: entry.label }),
                        }
                      : { tone: "error", title: tr(back) },
                  );
                });
              },
            },
          });
        });
      },
      reduced ? 0 : COLLAPSE_MS,
    );
  }

  const full = ids.length >= max;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] leading-5 text-fog">
          {t("account.gameIds.used", { count: ids.length, max })}
        </p>
        <Button
          size="sm"
          onClick={() => setAdding(true)}
          disabled={full || games.length === 0}
          icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
        >
          {t("account.gameIds.add")}
        </Button>
      </div>
      {full ? (
        <p className="mb-4 border-l-2 border-peach bg-peach-tint px-3 py-2 text-[14px] text-peach">
          {t("accountLive.gameIds.limit", { max })}
        </p>
      ) : null}

      {ids.length === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title={t("account.gameIds.emptyTitle")}
          description={t("account.gameIds.emptyMessage")}
        />
      ) : (
        <ul className="border-t border-steel">
          {ids.map((entry) => (
            <li
              key={entry.id}
              className={cx(
                "grid transition-[grid-template-rows,opacity] duration-[220ms] ease-out",
                leaving === entry.id ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
              )}
            >
              <div className="overflow-hidden">
                <div className="flex items-center gap-3 border-b border-steel py-3 max-[600px]:flex-wrap">
                  <Thumb initials={entry.game.initials} coverUrl={entry.game.coverUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {entry.label} <span className="text-fog">·</span>{" "}
                      {entry.game.name[contentLocale(locale)]}
                    </p>
                    <p className="truncate text-[13px] leading-5 text-fog">
                      {entry.fields.map((f, i) => (
                        <span key={f.key}>
                          {i > 0 ? " · " : ""}
                          {f.label[contentLocale(locale)]}{" "}
                          <span className="font-mono text-[12px] text-bone">{f.value}</span>
                        </span>
                      ))}
                      {entry.nickname ? `  ${entry.nickname}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2 max-[600px]:w-full max-[600px]:pl-[52px]">
                    <ButtonLink
                      size="sm"
                      href={toRoute(
                        `${localePath(locale, `/topup/${entry.game.slug}`)}?id=${entry.id}`,
                      )}
                    >
                      {t("account.gameIds.topUp")}
                    </ButtonLink>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("accountLive.gameIds.renameTitle", { label: entry.label })}
                      onClick={() => setRenaming(entry)}
                      icon={<Pencil size={16} strokeWidth={1.5} aria-hidden="true" />}
                    >
                      <span className="max-[600px]:sr-only">{t("accountLive.gameIds.rename")}</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("account.gameIds.removeLabel", { label: entry.label })}
                      disabled={leaving !== null}
                      onClick={() => remove(entry)}
                      icon={<Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />}
                    >
                      <span className="max-[600px]:sr-only">{t("account.gameIds.remove")}</span>
                    </Button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AddIdDialog locale={locale} games={games} open={adding} onClose={() => setAdding(false)} />
      <RenameDialog locale={locale} entry={renaming} onClose={() => setRenaming(null)} />
    </div>
  );
}

const selectClass =
  "h-12 w-full rounded-xs border border-steel bg-graphite px-3 outline-none focus:border-bone";

function AddIdDialog({
  locale,
  games,
  open,
  onClose,
}: {
  locale: Locale;
  games: SaveableGame[];
  open: boolean;
  onClose: () => void;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const [gameId, setGameId] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const game = games.find((g) => g.id === gameId);

  function close() {
    setGameId("");
    setError("");
    onClose();
  }

  function submit(form: FormData) {
    if (!game) {
      setError(t("accountLive.gameIds.errors.gameNotFound"));
      return;
    }
    const values: Record<string, string> = {};
    for (const f of game.fields) values[f.key] = String(form.get(`f_${f.key}`) ?? "");
    startTransition(async () => {
      const res = await addGameIdAction(locale, {
        gameRef: game.id,
        label: String(form.get("label") ?? ""),
        values,
      });
      if (!res.ok) {
        setError(t(res.error as MessageKey, res.vars));
        return;
      }
      toast({
        tone: "success",
        title: t((res.message ?? "accountLive.gameIds.saved") as MessageKey),
      });
      close();
    });
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={t("accountLive.gameIds.formTitle")}
      closeLabel={t("common.close")}
    >
      {games.length === 0 ? (
        <p className="text-fog">{t("accountLive.gameIds.noGames")}</p>
      ) : (
        <form action={submit} className="flex flex-col gap-4" noValidate>
          {error ? (
            <p
              role="alert"
              className="border-l-2 border-peach bg-peach-tint px-3 py-2 text-[14px] text-peach"
            >
              {error}
            </p>
          ) : null}
          <div>
            <label htmlFor="add-id-game" className="mb-1.5 block text-[13px] leading-5 font-medium">
              {t("accountLive.gameIds.game")}
            </label>
            <select
              id="add-id-game"
              value={gameId}
              onChange={(e) => {
                setGameId(e.target.value);
                setError("");
              }}
              className={cx(selectClass, gameId ? "text-bone" : "text-fog")}
            >
              <option value="">{t("accountLive.gameIds.gamePlaceholder")}</option>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name[contentLocale(locale)]}
                </option>
              ))}
            </select>
          </div>
          {game?.fields.map((f) =>
            f.type === "select" ? (
              <div key={`${game.id}-${f.key}`}>
                <label
                  htmlFor={`add-${f.key}`}
                  className="mb-1.5 block text-[13px] leading-5 font-medium"
                >
                  {f.label[contentLocale(locale)]}
                </label>
                <select id={`add-${f.key}`} name={`f_${f.key}`} required className={selectClass}>
                  {f.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <TextField
                key={`${game.id}-${f.key}`}
                label={f.label[contentLocale(locale)]}
                name={`f_${f.key}`}
                placeholder={f.placeholder}
                inputMode={f.type === "number" ? "numeric" : undefined}
                maxLength={64}
                required
              />
            ),
          )}
          {game ? (
            <TextField
              label={t("accountLive.gameIds.label")}
              name="label"
              placeholder={t("accountLive.gameIds.labelPlaceholder")}
              hint={t("accountLive.gameIds.labelHint", { max: LABEL_MAX })}
              maxLength={LABEL_MAX}
            />
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              {t("accountLive.gameIds.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={!game}
              loading={pending}
              loadingLabel={t("common.processing")}
            >
              {t("accountLive.gameIds.save")}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

function RenameDialog({
  locale,
  entry,
  onClose,
}: {
  locale: Locale;
  entry: SavedId | null;
  onClose: () => void;
}) {
  const t = createTranslator(locale);
  const toast = useToast();
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function close() {
    setError("");
    onClose();
  }

  return (
    <Dialog
      open={entry !== null}
      onClose={close}
      title={entry ? t("accountLive.gameIds.renameTitle", { label: entry.label }) : ""}
      closeLabel={t("common.close")}
    >
      {entry ? (
        <form
          key={entry.id}
          action={(form) =>
            startTransition(async () => {
              const res = await renameGameIdAction(
                locale,
                entry.id,
                String(form.get("label") ?? ""),
              );
              if (!res.ok) {
                setError(t(res.error as MessageKey, res.vars));
                return;
              }
              toast({ tone: "success", title: t("accountLive.gameIds.renamed") });
              close();
            })
          }
          className="flex flex-col gap-4"
          noValidate
        >
          <TextField
            label={t("accountLive.gameIds.label")}
            name="label"
            defaultValue={entry.label}
            maxLength={LABEL_MAX}
            required
            error={error || undefined}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              {t("accountLive.gameIds.cancel")}
            </Button>
            <Button type="submit" loading={pending} loadingLabel={t("common.processing")}>
              {t("accountLive.profile.save")}
            </Button>
          </div>
        </form>
      ) : null}
    </Dialog>
  );
}
