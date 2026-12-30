import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  Inbox,
  Layers,
  Plus,
  Search,
  X,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";

import { buttonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { fieldHelp, fieldLabel, type FieldKey } from "@/i18n/fields";
import { listHref, type ListParams } from "@/lib/cms-url";
import { cx } from "@/lib/cx";
import { formatInteger } from "@/lib/format";
import type { ListResult } from "@/server/catalog/common";

import { BulkBar, BulkSubmit, SelectAll, ToolbarMenu } from "./list-select";

export type Column<R> = {
  field: FieldKey;
  cell: (row: R) => ReactNode;
  align?: "right";
  /** Ringkasan footer / subtotal grup (mis. jumlah). Dirender TEBAL (09 §2.1). */
  aggregate?: (rows: R[]) => ReactNode;
};

export type Facet = { key: string; field: FieldKey; options: { value: string; label: string }[] };

export type GroupBy<R> = {
  key: string;
  field: FieldKey;
  get: (row: R) => { key: string; label: ReactNode };
};

export type BulkAction = {
  id: string;
  label: string;
  action: (formData: FormData) => Promise<void>;
  danger?: boolean;
};

/**
 * ListPage — 09 §2.1. Satu kerangka untuk semua daftar CMS: judul + intro, tombol Baru,
 * toolbar cari (chip filter aktif di dalam kotak) + menu Filter & Kelompokkan, subtotal grup, pilih banyak + aksi massal,
 * ekspor CSV, 50 baris per halaman, header & footer total sticky, body scroll terbatas.
 * Semua state di URL (bisa dibagikan/di-bookmark). Server component: tanpa JS kecuali
 * kotak "pilih semua".
 */
export function ListPage<R>({
  locale,
  title,
  intro,
  basePath,
  params,
  result,
  columns,
  rowKey,
  rowLabel,
  rowHref,
  newHref,
  facets = [],
  groupBy = [],
  bulkActions = [],
  exportHref,
  summary,
}: {
  locale: Locale;
  title: string;
  intro?: string;
  basePath: string;
  params: ListParams;
  result: ListResult<R>;
  columns: readonly Column<R>[];
  rowKey: (row: R) => string;
  rowLabel: (row: R) => string;
  rowHref: (row: R) => Route;
  newHref?: Route;
  facets?: readonly Facet[];
  groupBy?: readonly GroupBy<R>[];
  bulkActions?: readonly BulkAction[];
  exportHref?: string;
  /** Angka ringkasan seluruh hasil (bukan hanya halaman ini), di bawah intro. */
  summary?: ReactNode;
}) {
  const t = createTranslator(locale);
  const { rows, total, page, pageCount } = result;
  const filtered = Boolean(params.q) || Object.keys(params.filters).length > 0;
  const from = total === 0 ? 0 : (page - 1) * 50 + 1;
  const to = Math.min(page * 50, total);
  const activeGroup = groupBy.find((g) => g.key === params.group);
  const hasAggregate = columns.some((c) => c.aggregate);
  const selectable = bulkActions.length > 0;
  const formId = `bulk-${basePath.replace(/\W/g, "")}`;

  // Chip filter aktif di dalam kotak cari — klik untuk menghapus satu filter.
  const activeChips: { key: string; label: string; value: string; removeHref: Route }[] = [];
  for (const facet of facets) {
    const v = params.filters[facet.key];
    if (!v) continue;
    activeChips.push({
      key: facet.key,
      label: fieldLabel(facet.field, locale),
      value: facet.options.find((o) => o.value === v)?.label ?? v,
      removeHref: listHref(basePath, params, { filter: [facet.key, null] }),
    });
  }
  if (activeGroup) {
    activeChips.push({
      key: "__group",
      label: t("cms.list.groupBy"),
      value: fieldLabel(activeGroup.field, locale),
      removeHref: listHref(basePath, params, { group: null }),
    });
  }

  const groups: { key: string; label: ReactNode; rows: R[] }[] = [];
  if (activeGroup) {
    for (const row of rows) {
      const g = activeGroup.get(row);
      const existing = groups.find((x) => x.key === g.key);
      if (existing) existing.rows.push(row);
      else groups.push({ ...g, rows: [row] });
    }
  }

  const renderRow = (row: R) => {
    const key = rowKey(row);
    return (
      <tr
        key={key}
        className="border-b border-steel transition-colors duration-[140ms] last:border-b-0 hover:bg-graphite"
      >
        {selectable ? (
          <td className="w-10 px-3">
            <input
              type="checkbox"
              name="ids"
              value={key}
              form={formId}
              aria-label={t("cms.list.selectRow", { name: rowLabel(row) })}
              className="size-4 accent-[var(--volt)]"
            />
          </td>
        ) : null}
        {columns.map((col, i) => (
          <td
            key={col.field}
            className={cx(
              "px-3 py-2 align-middle whitespace-nowrap",
              col.align === "right" && "text-right",
            )}
          >
            {i === 0 ? (
              <Link
                href={rowHref(row)}
                aria-label={t("cms.list.open", { name: rowLabel(row) })}
                className="font-semibold hover:text-volt"
              >
                {col.cell(row)}
              </Link>
            ) : (
              col.cell(row)
            )}
          </td>
        ))}
      </tr>
    );
  };

  return (
    <main className="px-6 py-5 max-[600px]:px-3">
      {/* Control panel */}
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="t-h1">{title}</h1>
          {intro ? <p className="mt-1 max-w-[70ch] text-[14px] text-fog">{intro}</p> : null}
          {summary ? <div className="mt-2">{summary}</div> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          {exportHref ? (
            <a
              href={withFilters(exportHref, params)}
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              <Download size={16} strokeWidth={1.5} aria-hidden="true" />
              {t("cms.list.exportCsv")}
            </a>
          ) : null}
          {newHref ? (
            <Link href={newHref} className={buttonClasses({ size: "sm" })}>
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
              {t("cms.list.new")}
            </Link>
          ) : null}
        </div>
      </div>

      {/* Toolbar (09 §2.1, gaya control panel Odoo): cari + chip filter aktif di dalam kotak,
          menu Filter & Kelompokkan, rentang + pager di kanan. */}
      <div className="relative mt-4 flex flex-wrap items-center gap-2">
        <form
          role="search"
          action={basePath}
          className="flex min-h-10 min-w-[260px] flex-1 flex-wrap items-center gap-1.5 border border-steel bg-graphite py-1 pl-3 focus-within:border-bone max-[600px]:min-w-0 max-[600px]:basis-full"
        >
          {Object.entries(params.filters).map(([k, v]) => (
            <input key={k} type="hidden" name={`f_${k}`} value={v} />
          ))}
          {params.group ? <input type="hidden" name="group" value={params.group} /> : null}
          <Search size={16} strokeWidth={1.5} className="shrink-0 text-fog" aria-hidden="true" />
          {activeChips.map((c) => (
            <Link
              key={c.key}
              href={c.removeHref}
              aria-label={t("cms.list.removeFilter", { name: `${c.label}: ${c.value}` })}
              className="group flex h-7 max-w-full items-center gap-1.5 border border-volt bg-volt-tint pr-1.5 pl-2 text-[12px]"
            >
              <span className="text-fog">{c.label}</span>
              <span className="truncate font-semibold text-bone">{c.value}</span>
              <X
                size={13}
                aria-hidden="true"
                className="shrink-0 text-fog group-hover:text-peach"
              />
            </Link>
          ))}
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ""}
            aria-label={t("cms.list.searchLabel")}
            placeholder={t("cms.list.searchPlaceholder")}
            className="h-8 min-w-[120px] flex-1 bg-transparent px-1.5 text-[14px] outline-none placeholder:text-ash"
          />
          <button
            type="submit"
            className="h-8 self-stretch border-l border-steel px-3 text-[13px] font-semibold text-fog hover:text-bone"
          >
            {t("cms.list.search")}
          </button>
        </form>

        {facets.length > 0 ? (
          <ToolbarMenu
            label={t("cms.list.filters")}
            icon={<Filter size={15} strokeWidth={1.5} aria-hidden="true" />}
            count={facets.filter((f) => params.filters[f.key]).length}
          >
            {facets.map((facet, i) => (
              <MenuSection key={facet.key} title={fieldLabel(facet.field, locale)} divider={i > 0}>
                <MenuItem
                  href={listHref(basePath, params, { filter: [facet.key, null] })}
                  active={!params.filters[facet.key]}
                >
                  {t("cms.list.all")}
                </MenuItem>
                {facet.options.map((o) => (
                  <MenuItem
                    key={o.value}
                    href={listHref(basePath, params, { filter: [facet.key, o.value] })}
                    active={params.filters[facet.key] === o.value}
                  >
                    {o.label}
                  </MenuItem>
                ))}
              </MenuSection>
            ))}
          </ToolbarMenu>
        ) : null}

        {groupBy.length > 0 ? (
          <ToolbarMenu
            label={t("cms.list.groupBy")}
            icon={<Layers size={15} strokeWidth={1.5} aria-hidden="true" />}
            count={activeGroup ? 1 : 0}
          >
            <MenuSection>
              <MenuItem href={listHref(basePath, params, { group: null })} active={!activeGroup}>
                {t("cms.list.groupNone")}
              </MenuItem>
              {groupBy.map((g) => (
                <MenuItem
                  key={g.key}
                  href={listHref(basePath, params, { group: g.key })}
                  active={activeGroup?.key === g.key}
                >
                  {fieldLabel(g.field, locale)}
                </MenuItem>
              ))}
            </MenuSection>
          </ToolbarMenu>
        ) : null}

        {filtered || activeGroup ? (
          <Link
            href={basePath as Route}
            className="flex h-10 items-center gap-1 px-2 text-[13px] text-fog hover:text-bone"
          >
            <X size={14} aria-hidden="true" />
            {t("cms.list.clearFilters")}
          </Link>
        ) : null}

        <Pager
          range={t("cms.list.range", {
            from: formatInteger(from, locale),
            to: formatInteger(to, locale),
            total: formatInteger(total, locale),
          })}
          prev={page > 1 ? listHref(basePath, params, { page: page - 1 }) : null}
          next={page < pageCount ? listHref(basePath, params, { page: page + 1 }) : null}
          prevLabel={t("cms.list.prev")}
          nextLabel={t("cms.list.next")}
          className="ml-auto"
        />

        {selectable && rows.length > 0 ? (
          <BulkBar
            formId={formId}
            label={t("cms.list.bulkLabel")}
            countLabel={t("cms.list.selectedCount")}
            clearLabel={t("cms.list.clearSelection")}
          >
            {bulkActions.map((b) => (
              <BulkSubmit
                key={b.id}
                formId={formId}
                action={b.action}
                danger={b.danger}
                emptyMessage={t("cms.bulk.none")}
              >
                {b.label}
              </BulkSubmit>
            ))}
          </BulkBar>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={filtered ? t("cms.list.noMatchTitle") : t("cms.list.emptyTitle")}
          description={
            filtered
              ? t("cms.list.noMatchMessage")
              : newHref
                ? t("cms.list.emptyMessage")
                : undefined
          }
          className="mt-6"
        />
      ) : (
        <div className="mt-4 max-h-[calc(100dvh-250px)] min-h-[240px] overflow-auto border border-steel">
          <table className="w-full border-collapse text-[13.5px]">
            <thead className="sticky top-0 z-10 bg-carbon">
              <tr className="border-b border-steel text-left">
                {selectable ? (
                  <th scope="col" className="w-10 px-3 py-2">
                    <SelectAll formId={formId} label={t("cms.list.selectAll")} />
                  </th>
                ) : null}
                {columns.map((col) => (
                  <th
                    key={col.field}
                    scope="col"
                    title={fieldHelp(col.field, locale)}
                    className={cx(
                      "t-micro px-3 py-2 font-semibold whitespace-nowrap text-fog",
                      col.align === "right" && "text-right",
                    )}
                  >
                    {fieldLabel(col.field, locale)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {activeGroup
                ? groups.map((g) => (
                    <Fragment key={g.key}>
                      <tr className="border-b border-steel bg-graphite">
                        <th
                          scope="rowgroup"
                          colSpan={selectable ? 2 : 1}
                          className="px-3 py-2 text-left font-bold"
                        >
                          {g.label}{" "}
                          <span className="font-normal text-fog">
                            ({formatInteger(g.rows.length, locale)})
                          </span>
                        </th>
                        {columns.slice(1).map((col) => (
                          <td
                            key={col.field}
                            className={cx(
                              "px-3 py-2 font-bold whitespace-nowrap",
                              col.align === "right" && "text-right",
                            )}
                          >
                            {col.aggregate ? col.aggregate(g.rows) : null}
                          </td>
                        ))}
                      </tr>
                      {g.rows.map(renderRow)}
                    </Fragment>
                  ))
                : rows.map(renderRow)}
            </tbody>
            {hasAggregate ? (
              <tfoot className="sticky bottom-0 z-10">
                <tr className="bg-carbon shadow-[0_-1px_0_var(--steel)]">
                  <th
                    scope="row"
                    colSpan={selectable ? 2 : 1}
                    className="px-3 py-2.5 text-left font-bold"
                  >
                    {t("cms.list.total")}
                  </th>
                  {columns.slice(1).map((col) => (
                    <td
                      key={col.field}
                      className={cx(
                        "px-3 py-2.5 font-bold whitespace-nowrap",
                        col.align === "right" && "text-right",
                      )}
                    >
                      {col.aggregate ? col.aggregate(rows) : null}
                    </td>
                  ))}
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}

      {rows.length > 0 ? (
        <Pager
          range={t("cms.list.range", {
            from: formatInteger(from, locale),
            to: formatInteger(to, locale),
            total: formatInteger(total, locale),
          })}
          prev={page > 1 ? listHref(basePath, params, { page: page - 1 }) : null}
          next={page < pageCount ? listHref(basePath, params, { page: page + 1 }) : null}
          prevLabel={t("cms.list.prev")}
          nextLabel={t("cms.list.next")}
          className="mt-3 justify-end"
        />
      ) : null}
    </main>
  );
}

/** Ekspor ikut filter & kata kunci yang sedang aktif. */
function withFilters(href: string, params: ListParams): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  for (const [k, v] of Object.entries(params.filters)) sp.set(`f_${k}`, v);
  const qs = sp.toString();
  return qs ? `${href}${href.includes("?") ? "&" : "?"}${qs}` : href;
}

function MenuSection({
  title,
  divider = false,
  children,
}: {
  title?: string;
  divider?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cx("py-1", divider && "border-t border-steel")}>
      {title ? <p className="t-micro px-3 pt-2 pb-1 text-fog">{title}</p> : null}
      <ul>{children}</ul>
    </div>
  );
}

function MenuItem({
  href,
  active,
  children,
}: {
  href: Route;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "true" : undefined}
        className={cx(
          "flex items-center gap-2 px-3 py-2 text-[14px] transition-colors duration-[140ms] hover:bg-graphite",
          active ? "font-semibold text-volt" : "text-bone",
        )}
      >
        <Check
          size={14}
          strokeWidth={2}
          aria-hidden="true"
          className={cx("shrink-0", active ? "opacity-100" : "opacity-0")}
        />
        <span className="min-w-0 truncate">{children}</span>
      </Link>
    </li>
  );
}

function Pager({
  range,
  prev,
  next,
  prevLabel,
  nextLabel,
  className,
}: {
  range: string;
  prev: Route | null;
  next: Route | null;
  prevLabel: string;
  nextLabel: string;
  className?: string;
}) {
  return (
    <div className={cx("flex items-center gap-2 text-[13px] text-fog", className)}>
      <span className="num whitespace-nowrap">{range}</span>
      <PagerLink href={prev} label={prevLabel}>
        <ChevronLeft size={16} aria-hidden="true" />
      </PagerLink>
      <PagerLink href={next} label={nextLabel}>
        <ChevronRight size={16} aria-hidden="true" />
      </PagerLink>
    </div>
  );
}

function PagerLink({
  href,
  label,
  children,
}: {
  href: Route | null;
  label: string;
  children: ReactNode;
}) {
  const cls = "grid size-8 place-items-center border border-steel";
  return href ? (
    <Link href={href} aria-label={label} className={cx(cls, "text-bone hover:border-bone")}>
      {children}
    </Link>
  ) : (
    <span aria-hidden="true" className={cx(cls, "text-ash")}>
      {children}
    </span>
  );
}
