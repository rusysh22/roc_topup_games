import { Download } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

export type ReportTabId = "sales" | "profit" | "methods" | "suppliers" | "manual";

const REPORT_TABS: readonly {
  id: ReportTabId;
  path: string;
  itemKey:
    "reportsSales" | "reportsProfit" | "reportsMethods" | "reportsSuppliers" | "reportsManual";
  introKey:
    "reportsSales" | "reportsProfit" | "reportsMethods" | "reportsSuppliers" | "reportsManual";
}[] = [
  { id: "sales", path: "/cms/reports", itemKey: "reportsSales", introKey: "reportsSales" },
  {
    id: "profit",
    path: "/cms/reports/profit",
    itemKey: "reportsProfit",
    introKey: "reportsProfit",
  },
  {
    id: "methods",
    path: "/cms/reports/methods",
    itemKey: "reportsMethods",
    introKey: "reportsMethods",
  },
  {
    id: "suppliers",
    path: "/cms/reports/suppliers",
    itemKey: "reportsSuppliers",
    introKey: "reportsSuppliers",
  },
  {
    id: "manual",
    path: "/cms/reports/manual",
    itemKey: "reportsManual",
    introKey: "reportsManual",
  },
];

export function ReportShell({
  locale,
  activeTab,
  from,
  to,
  exportResource,
  summary,
  children,
}: {
  locale: Locale;
  activeTab: ReportTabId;
  from: string;
  to: string;
  exportResource: string;
  summary: { label: string; value: string; tone?: "volt" | "peach" | "bone" }[];
  children: ReactNode;
}) {
  const t = createTranslator(locale);
  const current = REPORT_TABS.find((tab) => tab.id === activeTab) ?? REPORT_TABS[0]!;
  const qs = `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
  const exportHref = `/api/cms/export/${exportResource}?locale=${locale}&${qs}`;

  return (
    <div className="space-y-5 px-6 py-5 max-[600px]:px-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="t-h2">{t(`cms.items.${current.itemKey}`)}</h1>
          <p className="mt-1 text-[13.5px] text-fog">{t(`cms.intro.${current.introKey}`)}</p>
        </div>
        <a href={exportHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
          <Download size={14} aria-hidden="true" />
          {t("cms.list.exportCsv")}
        </a>
      </div>

      {/* Sub-tabs laporan */}
      <nav
        data-testid="report-tabs"
        aria-label={t("cms.modules.reports.label")}
        className="flex flex-wrap gap-2 border-b border-steel pb-3"
      >
        {REPORT_TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <Link
              key={tab.id}
              href={localePath(locale, `${tab.path}?${qs}`)}
              aria-current={active ? "page" : undefined}
              className={cx(
                "border px-3 py-1.5 text-[13px] font-medium transition-colors",
                active
                  ? "border-volt bg-volt text-volt-ink"
                  : "border-steel bg-carbon text-fog hover:border-smoke hover:text-bone",
              )}
            >
              {t(`cms.items.${tab.itemKey}`)}
            </Link>
          );
        })}
      </nav>

      {/* Filter rentang tanggal */}
      <form
        method="GET"
        className="flex flex-wrap items-end gap-3 border border-steel bg-carbon p-4"
      >
        <div>
          <label htmlFor="rep-from" className="mb-1 block text-[12px] font-medium text-fog">
            {t("cms.reports.fromDate")}
          </label>
          <input
            id="rep-from"
            name="from"
            type="date"
            defaultValue={from}
            className="h-9 border border-steel bg-graphite px-2.5 text-[13px] text-bone"
          />
        </div>
        <div>
          <label htmlFor="rep-to" className="mb-1 block text-[12px] font-medium text-fog">
            {t("cms.reports.toDate")}
          </label>
          <input
            id="rep-to"
            name="to"
            type="date"
            defaultValue={to}
            className="h-9 border border-steel bg-graphite px-2.5 text-[13px] text-bone"
          />
        </div>
        <button type="submit" className={buttonClasses({ variant: "primary", size: "sm" })}>
          {t("cms.reports.applyFilter")}
        </button>
      </form>

      {/* Kartu ringkasan */}
      {summary.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {summary.map((s) => (
            <section key={s.label} className="border border-steel bg-carbon p-4">
              <h2 className="text-[12px] text-fog">{s.label}</h2>
              <p
                className={cx(
                  "t-num-lg num mt-1 font-bold",
                  s.tone === "volt" ? "text-volt" : s.tone === "peach" ? "text-peach" : "text-bone",
                )}
              >
                {s.value}
              </p>
            </section>
          ))}
        </div>
      ) : null}

      <section className="min-w-0 border border-steel bg-carbon p-5">
        <div className="overflow-x-auto" tabIndex={0}>
          {children}
        </div>
      </section>
    </div>
  );
}
