import { Eye } from "lucide-react";
import type { ReactNode } from "react";

import { Tag } from "@/components/ui/tag";
import type { DemoOrder, OrderStatus } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatMoney } from "@/lib/format";

/**
 * Bagian kecil halaman akun (02 §6.6, 07 §7). Tanpa hook → dipakai server & client component.
 */

/** Kotak inisial 40×40 (mockup `.thumb`) — ikon game sampai aset resmi tersedia (OI-05). */
export function Thumb({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid size-10 shrink-0 place-items-center bg-graphite text-[12px] font-bold text-fog",
        className,
      )}
    >
      {initials}
    </span>
  );
}

/** Panel chamfer (07 §5): border steel, permukaan carbon. */
export function Panel({
  children,
  className,
  innerClassName,
  labelledBy,
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  labelledBy?: string;
}) {
  return (
    <section aria-labelledby={labelledBy} className={cx("cf", className)}>
      <div className={cx("in p-5 max-[600px]:p-4", innerClassName)}>{children}</div>
    </section>
  );
}

/** Pemberitahuan DEMO (04 DON'T #9): data contoh wajib berlabel. */
export function DemoNotice({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <div
      role="note"
      className="flex items-start gap-3 border border-dashed border-steel px-4 py-3 text-[13px] leading-5 text-fog"
    >
      <Eye size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden="true" />
      <p>
        <Tag tone="bone" className="mr-2 align-[1px]">
          {t("account.demoTag")}
        </Tag>
        {t("account.demoNotice")}
      </p>
    </div>
  );
}

/**
 * Status pesanan — 07 §3.2: sukses volt, diproses/menunggu bone + titik berdenyut (P2/P6),
 * gagal peach. Tidak ada warna ketiga; teks dari kamus, bukan nama enum (04 DON'T #10).
 */
const STATUS_TONE: Record<OrderStatus, string> = {
  success: "text-volt",
  processing: "text-bone",
  pending: "text-bone",
  failed: "text-peach",
};

export function StatusLabel({ status, locale }: { status: OrderStatus; locale: Locale }) {
  const t = createTranslator(locale);
  const waiting = status === "processing" || status === "pending";
  return (
    <span
      className={cx(
        "inline-flex items-center gap-2 text-[13px] leading-5 font-medium",
        STATUS_TONE[status],
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "inline-block size-2 bg-current",
          waiting && "animate-[pulse_1.2s_ease-in-out_infinite]",
        )}
      />
      {t(`account.orders.status.${status}`)}
    </span>
  );
}

/** Baris pesanan: game + item + akun, invoice mono, total & status di kanan. */
export function OrderRow({ order, locale }: { order: DemoOrder; locale: Locale }) {
  const t = createTranslator(locale);
  return (
    <li className="flex gap-3 border-t border-steel py-3.5 first:border-t-0 max-[600px]:flex-wrap">
      <Thumb initials={order.initials} />
      <div className="min-w-0 flex-1">
        <p className="font-medium">
          {order.game} <span className="text-fog">·</span> {order.item}
        </p>
        <p className="truncate text-[13px] leading-5 text-fog">{order.account}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] leading-5 text-fog">
          <span className="font-mono text-[12px] text-bone">{order.invoice}</span>
          <span>{formatDateTimeShortWib(order.createdAt, locale)}</span>
        </p>
      </div>
      <div className="shrink-0 text-right max-[600px]:flex max-[600px]:w-full max-[600px]:items-center max-[600px]:justify-between max-[600px]:pl-[52px] max-[600px]:text-left">
        <p className="t-h3 num whitespace-nowrap">{formatMoney(order.amount, locale)}</p>
        <div className="max-[600px]:text-right">
          <StatusLabel status={order.status} locale={locale} />
          <p className="text-[12px] leading-4 text-fog">
            {t(order.status === "pending" ? "account.orders.payWith" : "account.orders.paidWith", {
              method: order.method === "BALANCE" ? t("account.overview.balance") : order.method,
            })}
          </p>
        </div>
      </div>
    </li>
  );
}

/** Judul section dengan aksi opsional di kanan. */
export function SectionHeader({
  id,
  title,
  action,
  as = "h2",
}: {
  id?: string;
  title: string;
  action?: ReactNode;
  as?: "h1" | "h2";
}) {
  const Heading = as;
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <Heading id={id} className={as === "h1" ? "t-h1" : "t-h2"}>
        {title}
      </Heading>
      {action}
    </div>
  );
}
