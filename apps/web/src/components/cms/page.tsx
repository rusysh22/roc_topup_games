import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/format";

import { CONTROL_WIDTH, type ControlWidth } from "./control";

/**
 * Fondasi halaman CMS (D-072). Semua layar memakai jarak tepi, kepala halaman, panel, kartu
 * angka, dan susunan label yang sama dari sini; ListPage/FormPage/Wizard memakai `PAGE_CLS`.
 */
export const PAGE_CLS = "min-w-0 px-6 pt-5 pb-10 max-[600px]:px-3 max-[600px]:pt-4";

/** `detail`: halaman satu data dibatasi lebarnya; `full`: daftar, papan, dan laporan. */
export function CmsPage({
  children,
  className,
  width = "full",
}: {
  children: ReactNode;
  className?: string;
  width?: "full" | "detail";
}) {
  return (
    <main className={cx(PAGE_CLS, className)}>
      {width === "detail" ? <div className="max-w-[1240px] space-y-4">{children}</div> : children}
    </main>
  );
}

export function BackLink({ href, children }: { href: Route; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-8 items-center gap-1.5 text-[13px] text-fog hover:text-bone"
    >
      <ArrowLeft size={14} aria-hidden="true" />
      {children}
    </Link>
  );
}

/** Kepala halaman: judul, status di sampingnya, penjelasan singkat, dan aksi di kanan. */
export function PageHeader({
  title,
  intro,
  badge,
  actions,
  mono = false,
  children,
}: {
  title: ReactNode;
  intro?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  /** Judul berupa kode (invoice, ID). */
  mono?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-[260px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h1 className={cx("t-h1 min-w-0 break-words", mono && "cms-mono-title")}>{title}</h1>
          {badge}
        </div>
        {intro ? <p className="mt-1 max-w-[70ch] text-[14px] text-fog">{intro}</p> : null}
        {children}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 empty:hidden">{actions}</div>
      ) : null}
    </div>
  );
}

/** Panel isi: garis, latar, dan jarak dalam yang sama di seluruh CMS. */
export function Panel({
  title,
  intro,
  actions,
  id,
  className,
  children,
  as: Heading = "h2",
  ...rest
}: {
  title?: ReactNode;
  intro?: ReactNode;
  actions?: ReactNode;
  id?: string;
  className?: string;
  children?: ReactNode;
  as?: "h2" | "h3";
  "data-testid"?: string;
}) {
  return (
    <section
      id={id}
      data-testid={rest["data-testid"]}
      className={cx("min-w-0 border border-steel bg-carbon p-5 max-[600px]:p-4", className)}
    >
      {title || actions ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            {title ? <Heading className="t-h3">{title}</Heading> : null}
            {intro ? <p className="mt-1 max-w-[70ch] text-[13px] text-fog">{intro}</p> : null}
          </div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type StatTone = "volt" | "peach" | "bone";

export function StatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3 max-[600px]:grid-cols-2 max-[600px]:gap-2",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Kartu angka ringkasan (dashboard, laporan, rekonsiliasi). */
export function StatTile({
  label,
  value,
  tone = "bone",
  as: Heading = "h2",
  children,
  testId,
}: {
  label: ReactNode;
  value: ReactNode;
  tone?: StatTone;
  as?: "h2" | "h3";
  children?: ReactNode;
  testId?: string;
}) {
  return (
    <section className="min-w-0 border border-steel bg-carbon p-4 max-[600px]:p-3">
      <Heading className="text-[12px] leading-4 text-fog">{label}</Heading>
      <p
        data-testid={testId}
        className={cx(
          "t-num-xl num mt-1 break-words max-[600px]:text-[18px]! max-[600px]:leading-6!",
          tone === "volt" ? "text-volt" : tone === "peach" ? "text-peach" : "text-bone",
        )}
      >
        {value}
      </p>
      {children}
    </section>
  );
}

/** Pasangan label dan nilai (rincian pesanan, audit, refund). */
export function DetailList({
  items,
  className,
}: {
  items: readonly { label: ReactNode; value: ReactNode; wide?: boolean; mono?: boolean }[];
  className?: string;
}) {
  return (
    <dl
      className={cx(
        "grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-x-6 gap-y-4",
        className,
      )}
    >
      {items.map((it, i) => (
        <div key={i} className={cx("min-w-0", it.wide && "col-span-full")}>
          <dt className="text-[12px] leading-4 text-fog">{it.label}</dt>
          <dd
            className={cx(
              "mt-1 text-[14px] leading-5 [overflow-wrap:anywhere]",
              it.mono && "font-mono text-[13px]",
            )}
          >
            {it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Label + kontrol + bantuan/kesalahan untuk form singkat di luar FormPage. */
export function LabeledField({
  label,
  htmlFor,
  help,
  error,
  required,
  width = "full",
  className,
  children,
}: {
  label: ReactNode;
  htmlFor: string;
  help?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  width?: ControlWidth;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("min-w-0", className)}>
      <div className="mb-1.5 flex min-h-6 items-center gap-1.5 text-[13px] leading-5">
        <label htmlFor={htmlFor} className="font-medium">
          {label}
        </label>
        {required ? (
          <span className="text-peach" aria-hidden="true">
            *
          </span>
        ) : null}
      </div>
      <div className={CONTROL_WIDTH[width]}>{children}</div>
      {help ? (
        <p id={`${htmlFor}-help`} className="mt-1.5 text-[12px] leading-4 text-fog">
          {help}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-err`} role="alert" className="mt-1.5 text-[13px] leading-5 text-peach">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Mutasi saldo dengan tanda dan warna: masuk ungu, keluar merah. */
export function SignedMoney({ amount, locale }: { amount: bigint; locale: Locale }) {
  const up = amount >= 0n;
  return (
    <span className={cx("num font-semibold whitespace-nowrap", up ? "text-volt" : "text-peach")}>
      {up ? "+" : "-"}
      {formatMoney(up ? amount : -amount, locale)}
    </span>
  );
}
