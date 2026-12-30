"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { createTranslator, type Locale } from "@/i18n";
import { cx } from "@/lib/cx";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
};

const INITIAL = 3;

/** Notifikasi akun: 3 terbaru dulu, sisanya lewat "Tampilkan lebih banyak" (D-062). */
export function NotificationList({
  items,
  locale,
}: {
  items: readonly NotificationItem[];
  locale: Locale;
}) {
  const t = createTranslator(locale);
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.slice(0, INITIAL);
  return (
    <>
      <ul id="notification-list" className="divide-y divide-steel">
        {visible.map((n) => (
          <li
            key={n.id}
            data-testid="notification-row"
            className={cx("py-3", n.unread && "border-l-2 border-l-volt bg-void/40 pl-3")}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <span className="text-[14px] font-semibold text-bone">{n.title}</span>
              <time className="text-[12px] text-fog">{n.time}</time>
            </div>
            <p className="mt-1 text-[13px] leading-5 text-fog">{n.body}</p>
          </li>
        ))}
      </ul>
      {items.length > INITIAL ? (
        <div className="mt-3 text-center">
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={expanded}
            aria-controls="notification-list"
            data-testid="notification-more"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? t("common.showLess") : t("common.showMore")}
          </Button>
        </div>
      ) : null}
    </>
  );
}
