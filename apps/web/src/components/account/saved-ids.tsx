"use client";

import { Gamepad2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { DEMO_GAME_IDS, MAX_GAME_IDS, type DemoGameId } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { usePrefersReducedMotion } from "@/lib/hooks";

import { DemoActionButton } from "./demo-action";
import { Thumb } from "./parts";

const COLLAPSE_MS = 220;

/**
 * ACC-04 — ID game tersimpan (maks 20). Hapus = A3: baris collapse + fade 220ms, lalu toast
 * dengan "Urungkan". Reduced motion: instan. Pratinjau DEMO: hanya state lokal.
 */
export function SavedIds({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const toast = useToast();
  const reduced = usePrefersReducedMotion();
  const [list, setList] = useState<DemoGameId[]>([...DEMO_GAME_IDS]);
  const [leaving, setLeaving] = useState<string | null>(null);

  function remove(entry: DemoGameId) {
    const index = list.findIndex((item) => item.id === entry.id);
    setLeaving(entry.id);
    // Timer, bukan `transitionend`: reduced motion memendekkan transisi jadi 1ms (catatan memori).
    setTimeout(
      () => {
        setList((current) => current.filter((item) => item.id !== entry.id));
        setLeaving(null);
        toast({
          tone: "info",
          title: t("account.gameIds.removed", { label: entry.label }),
          action: {
            label: t("account.gameIds.undo"),
            onClick: () => {
              setList((current) => {
                if (current.some((item) => item.id === entry.id)) return current;
                const next = [...current];
                next.splice(Math.min(index, next.length), 0, entry);
                return next;
              });
            },
          },
        });
      },
      reduced ? 0 : COLLAPSE_MS,
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] leading-5 text-fog">
          {t("account.gameIds.used", { count: list.length, max: MAX_GAME_IDS })}
        </p>
        <DemoActionButton
          locale={locale}
          icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
        >
          {t("account.gameIds.add")}
        </DemoActionButton>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title={t("account.gameIds.emptyTitle")}
          description={t("account.gameIds.emptyMessage")}
        />
      ) : (
        <ul className="border-t border-steel">
          {list.map((entry) => (
            <li
              key={entry.id}
              className={cx(
                "grid transition-[grid-template-rows,opacity] duration-[220ms] ease-out",
                leaving === entry.id ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100",
              )}
            >
              <div className="overflow-hidden">
                <div className="flex items-center gap-3 border-b border-steel py-3 max-[600px]:flex-wrap">
                  <Thumb initials={entry.initials} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {entry.label} <span className="text-fog">·</span> {entry.game}
                    </p>
                    <p className="truncate text-[13px] leading-5 text-fog">
                      <span className="font-mono text-[12px] text-bone">{entry.accountId}</span>
                      {"  "}
                      {entry.nickname}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2 max-[600px]:w-full max-[600px]:pl-[52px]">
                    <DemoActionButton locale={locale} variant="primary">
                      {t("account.gameIds.topUp")}
                    </DemoActionButton>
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
    </div>
  );
}
