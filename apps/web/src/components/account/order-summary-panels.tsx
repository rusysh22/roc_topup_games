import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { NavPending } from "@/components/ui/nav-pending";
import { cx } from "@/lib/cx";

/**
 * Baris angka ringkas (total belanja, hemat, …): kolom sejajar, bertumpuk rapi di HP.
 * Tiap kotak = tautan ke daftar yang membentuk angkanya.
 */
export function StatStrip({
  items,
}: {
  items: ReadonlyArray<{
    key: string;
    label: string;
    value: string;
    href: string;
    tone?: "success";
    /** Baris kecil di bawah angka. */
    hint?: string;
  }>;
}) {
  return (
    <ul
      data-testid="account-stats"
      className={cx(
        "grid gap-px border border-steel bg-steel",
        items.length === 3
          ? "grid-cols-3 max-[600px]:grid-cols-2"
          : items.length === 4
            ? "grid-cols-4 max-[1180px]:grid-cols-2"
            : "grid-cols-2",
      )}
    >
      {items.map((s, i) => (
        <li
          key={s.key}
          className={cx("bg-carbon", items.length === 3 && i === 2 && "max-[600px]:col-span-2")}
        >
          <Link
            href={s.href as never}
            data-testid={`stat-${s.key}`}
            className="group block h-full px-5 py-4 transition-colors duration-[140ms] hover:bg-graphite focus-visible:-outline-offset-2 max-[600px]:px-4 max-[600px]:py-3"
          >
            <span className="flex items-center justify-between gap-2 text-[13px] leading-5 text-fog">
              {s.label}
              <ChevronRight
                size={15}
                strokeWidth={1.75}
                className="shrink-0 transition-colors group-hover:text-volt"
                aria-hidden="true"
              />
            </span>
            <b
              className={cx(
                "num mt-0.5 block text-[20px] leading-7 font-bold max-[600px]:text-[17px]",
                s.tone === "success" && "text-success",
              )}
            >
              {s.value}
            </b>
            {s.hint ? (
              <span className="block text-[12px] leading-4 text-warning">{s.hint}</span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Tab status pesanan dengan jumlahnya; tiap tab = tautan filter. HP: 3×2, semua terlihat. */
export function StatusTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: ReadonlyArray<{ key: string; label: string; count: string; href: string; active: boolean }>;
}) {
  return (
    <nav aria-label={label} className="overflow-x-auto border border-steel bg-carbon p-1">
      <ul className="flex gap-1 max-[600px]:grid max-[600px]:grid-cols-3">
        {tabs.map((tab) => (
          <li key={tab.key} className="min-w-[64px] flex-1 max-[600px]:min-w-0">
            <Link
              href={tab.href as never}
              scroll={false}
              aria-current={tab.active ? "page" : undefined}
              data-testid={`orders-tab-${tab.key}`}
              className={cx(
                "flex h-full flex-col items-center gap-0.5 px-1 py-2.5 text-center max-[600px]:py-2 transition-colors duration-[140ms] focus-visible:-outline-offset-2",
                tab.active ? "bg-volt-tint text-volt" : "text-fog hover:bg-graphite",
              )}
            >
              <b className={cx("num text-[17px] leading-6", !tab.active && "text-bone")}>
                {tab.count}
              </b>
              <span className="text-[12px] leading-4">{tab.label}</span>
              <NavPending />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
