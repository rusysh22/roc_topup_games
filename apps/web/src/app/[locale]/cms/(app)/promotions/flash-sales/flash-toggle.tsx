"use client";

import { useTransition } from "react";

import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";

import { toggleFlashSaleAction } from "./actions";

export function FlashToggle({
  locale,
  id,
  active,
}: {
  locale: Locale;
  id: string;
  active: boolean;
}) {
  const t = createTranslator(locale);
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      data-testid={`flash-toggle-${id}`}
      onClick={(e) => {
        e.stopPropagation();
        startTransition(async () => {
          await toggleFlashSaleAction(locale, id, !active);
        });
      }}
      className="border border-steel bg-graphite px-2.5 py-1 text-[12px] font-semibold text-bone transition-colors hover:border-volt hover:text-volt disabled:opacity-50"
    >
      {active ? t("cms.flashWizard.toggleOff") : t("cms.flashWizard.toggleActive")}
    </button>
  );
}
