import { Download } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { buttonClasses } from "@/components/ui/button";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { localePath } from "@/lib/routes";

import { DateRangeFilter } from "./date-range-filter";
import { CmsPage, PageHeader, StatGrid, StatTile } from "./page";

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
    <CmsPage className="space-y-5">
      <PageHeader
        title={t(`cms.items.${current.itemKey}`)}
        intro={t(`cms.intro.${current.introKey}`)}
        actions={
          <a href={exportHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
            <Download size={16} strokeWidth={1.5} aria-hidden="true" />
            {t("cms.list.exportCsv")}
          </a>
        }
      />

      {/* Sub-tabs laporan */}
      <nav
        data-testid="report-tabs"
        aria-label={t("cms.modules.reports.label")}
        className="cms-scroll-x flex border-b border-steel"
      >
        {REPORT_TABS.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <Link
              key={tab.id}
              href={localePath(locale, `${tab.path}?${qs}`)}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex min-h-11 shrink-0 items-center border-b-2 px-4 text-[14px] font-semibold whitespace-nowrap transition-colors",
                active ? "border-volt text-bone" : "border-transparent text-fog hover:text-bone",
              )}
            >
              {t(`cms.items.${tab.itemKey}`)}
            </Link>
          );
        })}
      </nav>

      <DateRangeFilter locale={locale} from={from} to={to} />

      {summary.length > 0 ? (
        <StatGrid>
          {summary.map((s) => (
            <StatTile key={s.label} label={s.label} value={s.value} tone={s.tone} />
          ))}
        </StatGrid>
      ) : null}

      {children}
    </CmsPage>
  );
}
