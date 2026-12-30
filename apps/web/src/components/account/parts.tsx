import Link from "next/link";
import type { ReactNode } from "react";

import type { DemoOrder, OrderStatus } from "@/fixtures/account";
import { createTranslator } from "@/i18n";
import type { Locale } from "@/i18n/config";
import { cx } from "@/lib/cx";
import { formatDateTimeShortWib, formatMoney } from "@/lib/format";
import type { RefundStatusCode } from "@/lib/orders/refund";
import { localePath } from "@/lib/routes";

/**
 * Bagian kecil halaman akun (02 §6.6, 07 §7). Tanpa hook → dipakai server & client component.
 */

export type AccountOrderStatus = OrderStatus | "refunded" | "expired" | "cancelled";

/** Kotak sampul 40×40 (mockup `.thumb`): menampilkan gambar game atau inisial fallback. */
export function Thumb({
  initials,
  coverUrl,
  className,
}: {
  initials: string;
  coverUrl?: string;
  className?: string;
}) {
  if (coverUrl) {
    return (
      <span
        aria-hidden="true"
        className={cx("relative size-10 shrink-0 overflow-hidden bg-graphite", className)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverUrl} alt="" className="size-full object-cover" />
      </span>
    );
  }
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
    <section aria-labelledby={labelledBy} data-fx-top className={cx("cf", className)}>
      <div className={cx("in p-5 max-[600px]:p-4", innerClassName)}>{children}</div>
    </section>
  );
}

/**
 * Status pesanan: tiap status warna sendiri (feedback klien) — sukses hijau, diproses biru,
 * menunggu kuning (+ titik berdenyut P2/P6), gagal peach, refund ungu. Teks dari kamus.
 */
const STATUS_TONE: Record<AccountOrderStatus, string> = {
  success: "text-success",
  processing: "text-info",
  pending: "text-warning",
  failed: "text-peach",
  refunded: "text-volt",
  expired: "text-fog",
  cancelled: "text-fog",
};

export function StatusLabel({ status, locale }: { status: AccountOrderStatus; locale: Locale }) {
  const t = createTranslator(locale);
  const waiting = status === "processing" || status === "pending";
  return (
    <span
      className={cx(
        "inline-flex flex-none items-center gap-2 text-[13px] leading-5 font-medium whitespace-nowrap",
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

export type AccountOrderItem = Omit<DemoOrder, "status"> & {
  status: AccountOrderStatus;
  coverUrl?: string;
  href?: string;
  /** Potongan kode promo + poin pada pesanan berhasil. */
  saved?: bigint;
  /** Pesanan batal/kedaluwarsa yang tidak pernah dibayar. */
  unpaid?: boolean;
  /** Status pengajuan refund; yang sudah cair tampil sebagai status pesanan. */
  refund?: RefundStatusCode;
};

/**
 * Baris pesanan: game + item + akun, invoice mono, total & status di kanan. HP: status & cara bayar
 * di baris paling atas, lalu isi pesanan, dan total di bawahnya.
 */
export function OrderRow({ order, locale }: { order: AccountOrderItem; locale: Locale }) {
  const t = createTranslator(locale);
  const inner = (
    <>
      <Thumb initials={order.initials} coverUrl={order.coverUrl} className="max-[600px]:order-2" />
      <div className="min-w-0 flex-1 max-[600px]:order-3">
        <p className="font-medium">
          {order.game} <span className="text-fog">·</span> {order.item}
        </p>
        <p className="truncate text-[13px] leading-5 text-fog">{order.account}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-[13px] leading-5 text-fog">
          <span className="font-mono text-[12px] text-bone">{order.invoice}</span>
          <span>{formatDateTimeShortWib(order.createdAt, locale)}</span>
          {order.saved ? (
            <span className="text-success">
              {t("accountLive.stats.savedOn", { amount: formatMoney(order.saved, locale) })}
            </span>
          ) : null}
          {order.refund && order.status !== "refunded" ? (
            <span
              data-testid="order-refund-status"
              className={order.refund === "REJECTED" ? "text-peach" : "text-warning"}
            >
              {t("accountLive.stats.refundStatus", {
                status: t(`order.refund.status.${order.refund}`),
              })}
            </span>
          ) : null}
        </p>
      </div>
      <div className="shrink-0 text-right max-[600px]:contents">
        <p className="t-h3 num whitespace-nowrap max-[600px]:order-4 max-[600px]:basis-full">
          {formatMoney(order.amount, locale)}
        </p>
        <div className="max-[600px]:order-1 max-[600px]:flex max-[600px]:basis-full max-[600px]:items-center max-[600px]:justify-between max-[600px]:gap-3">
          <StatusLabel status={order.status} locale={locale} />
          <p className="min-w-0 truncate text-[12px] leading-4 text-fog">
            {order.unpaid
              ? t("account.orders.notPaid")
              : t(
                  order.status === "pending" ? "account.orders.payWith" : "account.orders.paidWith",
                  {
                    method:
                      order.method === "BALANCE" ? t("account.overview.balance") : order.method,
                  },
                )}
          </p>
        </div>
      </div>
    </>
  );

  if (order.href) {
    return (
      <li className="border-t border-steel first:border-t-0">
        <Link
          href={localePath(locale, order.href)}
          className="flex gap-3 py-3.5 transition-colors duration-[140ms] hover:bg-graphite/50 max-[600px]:flex-wrap max-[600px]:gap-y-1.5"
        >
          {inner}
        </Link>
      </li>
    );
  }
  return (
    <li className="flex gap-3 border-t border-steel py-3.5 first:border-t-0 max-[600px]:flex-wrap">
      {inner}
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

export { IconTile, StateChip, type IconTone } from "@/components/ui/icon-tile";
