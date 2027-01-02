import "server-only";

import type {
  DeliveryType,
  FulfillmentStatus,
  ManualTaskStatus,
  OrderStatus,
  PaymentGroup,
  PaymentStatus,
  RefundDestination,
  RefundReason,
  RefundStatus,
} from "@/generated/prisma/enums";
import type { L10n } from "@/components/store/types";

import { getStoreContentConfig } from "../content/service";
import { db } from "../db";
import { itemThemeFor } from "@/lib/item-theme";
import { canRequestRefund, maskPayoutNumber, refundDeadline } from "@/lib/orders/refund";
import { decryptPii } from "@/lib/pii/crypto";
import { isIconPreset, type ItemIconSpec } from "@/lib/item-icons";

import { mediaUrl } from "../storage";

import { verifyOrderToken } from "./tokens";

export type PublicOrderView = {
  invoice: string;
  status: OrderStatus;
  locale: string;
  gameSlug: string;
  gameName: L10n;
  skuName: L10n;
  qty: number;
  deliveryType: DeliveryType;
  /** Game login (D-055): nomor WhatsApp admin tujuan data login; `null` = bukan game login. */
  loginWhatsapp: string | null;
  itemSummary: {
    baseQty: number;
    bonusQty: number;
  };
  itemIcon: ItemIconSpec;
  accountSummary: string;
  nickname: string;
  subtotal: string;
  fee: string;
  promoDiscount: string;
  pointsUsed: number;
  pointsDiscount: string;
  pointsEarned: number;
  total: string;
  expiresAt: string;
  paidAt: string | null;
  completedAt: string | null;
  createdAt: string;
  serial: string;
  proofUrl: string | null;
  fulfillmentStatus: FulfillmentStatus | null;
  fulfillmentErrorKind: string;
  manualQueue: {
    status: ManualTaskStatus;
    position: number | null;
    slaDueAt: string;
    notes: string;
  } | null;
  timeline: {
    id: string;
    type: string;
    toStatus: OrderStatus;
    createdAt: string;
    note: string;
  }[];
  payment: {
    methodCode: string;
    methodName: L10n;
    group: PaymentGroup;
    logoUrl: string | null;
    gateway: string;
    status: PaymentStatus;
    qrString: string;
    vaNumber: string;
    payCode: string;
    deeplink: string;
    expiresAt: string;
  } | null;
  canReview: boolean;
  review: {
    id: string;
    rating: number;
    comment: string;
    authorMask: string;
    createdAt: string;
  } | null;
  /** Pengajuan refund pembeli (D-068); `null` = belum pernah diajukan. */
  refund: {
    status: RefundStatus;
    reason: RefundReason;
    destination: RefundDestination;
    /** Tujuan transfer tersamar, mis. "BCA ••••1234". */
    payout: string;
    reviewNote: string;
    proofUrl: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  canRequestRefund: boolean;
  /** Batas pengajuan untuk pesanan selesai. */
  refundUntil: string | null;
  /** Ke mana dana kembali bila mengajukan: akun → saldo, tanpa akun → bank/e-wallet. */
  refundDestination: RefundDestination;
  /** Bukti pembeli tanpa akun: nomor WhatsApp, atau email bila nomornya tidak diisi. */
  refundProof: "PHONE" | "EMAIL";
};

function formatAccountSummary(accountData: unknown): string {
  if (typeof accountData !== "object" || accountData === null || Array.isArray(accountData)) {
    return "";
  }
  const vals = Object.values(accountData).filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );
  if (vals.length === 0) return "";
  return vals.length === 1 ? vals[0]! : `${vals[0]} (${vals.slice(1).join(" / ")})`;
}

function publicEventNote(data: unknown): string {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return "";
  const rec = data as Record<string, unknown>;
  if (typeof rec.notes === "string" && rec.notes.trim()) return rec.notes.trim();
  return "";
}

/**
 * Baca data publik halaman `/order/[invoice]?t=` (02 PAY-01, PAY-07–09).
 * Hanya mengembalikan data jika `token` cocok dengan `publicTokenHash` (timing-safe).
 */
export async function getPublicOrderByInvoiceAndToken(
  invoice: string,
  token: string,
): Promise<PublicOrderView | null> {
  if (!invoice || !token) return null;
  const order = await db.order.findUnique({
    where: { invoice },
    include: {
      lines: {
        take: 1,
        include: {
          game: { select: { slug: true, nameId: true, nameEn: true, loginViaWhatsapp: true } },
          sku: {
            select: {
              deliveryType: true,
              nameId: true,
              nameEn: true,
              baseQty: true,
              bonusQty: true,
              iconKey: true,
              group: { select: { iconPreset: true, iconKey: true } },
            },
          },
          fulfillments: {
            orderBy: { attempt: "desc" },
            take: 1,
          },
          manualTask: true,
        },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { method: { select: { nameId: true, nameEn: true, logoKey: true } } },
      },
      events: {
        orderBy: { createdAt: "desc" },
        take: 8,
      },
      review: {
        select: {
          id: true,
          rating: true,
          comment: true,
          authorMask: true,
          createdAt: true,
        },
      },
      refundRequest: true,
    },
  });
  if (!order) return null;
  if (!verifyOrderToken(token, order.publicTokenHash)) return null;

  const line = order.lines[0];
  const pay = order.payments[0];
  const refund = order.refundRequest;
  const latestFulfillment = line?.fulfillments[0] ?? null;
  const task = line?.manualTask ?? null;

  let queuePosition: number | null = null;
  if (task && task.status === "WAITING") {
    queuePosition = await db.manualTask.count({
      where: {
        status: "WAITING",
        OR: [
          { slaDueAt: { lt: task.slaDueAt } },
          { slaDueAt: task.slaDueAt, createdAt: { lte: task.createdAt } },
        ],
      },
    });
  }

  return {
    invoice: order.invoice,
    status: order.status,
    locale: order.locale,
    gameSlug: line?.game.slug ?? "",
    gameName: {
      id: line?.gameNameId ?? "",
      en: line?.gameNameEn || line?.gameNameId || "",
    },
    skuName: {
      id: line?.skuNameId ?? "",
      en: line?.skuNameEn || line?.skuNameId || "",
    },
    qty: line?.qty ?? 1,
    deliveryType: line?.sku.deliveryType ?? "AUTO",
    loginWhatsapp: line?.game.loginViaWhatsapp
      ? (await getStoreContentConfig()).contactCs.whatsapp
      : null,
    itemSummary: {
      baseQty: line?.sku.baseQty ?? 0,
      bonusQty: line?.sku.bonusQty ?? 0,
    },
    itemIcon: {
      preset:
        line?.sku.group && isIconPreset(line.sku.group.iconPreset)
          ? line.sku.group.iconPreset
          : "diamond",
      theme: line
        ? itemThemeFor(
            `${line.sku.nameId} ${line.sku.nameEn}`,
            `${line.game.nameId} ${line.game.nameEn}`,
            line.sku.baseQty + line.sku.bonusQty,
          )
        : undefined,
      imageUrl: mediaUrl(line?.sku.iconKey ?? line?.sku.group?.iconKey) ?? null,
    },
    accountSummary: formatAccountSummary(line?.accountData),
    nickname: line?.nickname ?? "",
    subtotal: order.subtotal.toString(),
    fee: order.fee.toString(),
    promoDiscount: order.promoDiscount.toString(),
    pointsUsed: order.pointsUsed,
    pointsDiscount: order.pointsDiscount.toString(),
    pointsEarned: order.pointsEarned,
    total: order.total.toString(),
    expiresAt: order.expiresAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    serial: latestFulfillment?.status === "SUCCESS" ? latestFulfillment.serial : "",
    proofUrl: task?.proofKey ? (mediaUrl(task.proofKey) ?? null) : null,
    fulfillmentStatus: latestFulfillment?.status ?? null,
    fulfillmentErrorKind: latestFulfillment?.errorKind ?? "",
    manualQueue: task
      ? {
          status: task.status,
          position: queuePosition,
          slaDueAt: task.slaDueAt.toISOString(),
          notes: task.notes,
        }
      : null,
    timeline: [...order.events].reverse().map((ev) => ({
      id: ev.id,
      type: ev.type,
      toStatus: ev.toStatus,
      createdAt: ev.createdAt.toISOString(),
      note: publicEventNote(ev.data),
    })),
    payment: pay
      ? {
          methodCode: pay.methodCode,
          methodName: {
            id: pay.method.nameId,
            en: pay.method.nameEn || pay.method.nameId,
          },
          group: pay.methodGroup,
          logoUrl: mediaUrl(pay.method.logoKey) ?? null,
          gateway: pay.gateway,
          status: pay.status,
          qrString: pay.qrString,
          vaNumber: pay.vaNumber,
          payCode: pay.payCode,
          deeplink: pay.deeplink,
          expiresAt: pay.expiresAt.toISOString(),
        }
      : null,
    canReview: order.status === "SUCCESS" && !order.review,
    review: order.review
      ? {
          id: order.review.id,
          rating: order.review.rating,
          comment: order.review.comment,
          authorMask: order.review.authorMask,
          createdAt: order.review.createdAt.toISOString(),
        }
      : null,
    refund: refund
      ? {
          status: refund.status,
          reason: refund.reason,
          destination: refund.destination,
          payout: refund.payoutNumber
            ? `${refund.payoutChannel} ${maskPayoutNumber(decryptPii(refund.payoutNumber))}`
            : "",
          reviewNote: refund.reviewNote,
          proofUrl: mediaUrl(refund.proofKey) ?? null,
          createdAt: refund.createdAt.toISOString(),
          updatedAt: (refund.refundedAt ?? refund.reviewedAt ?? refund.updatedAt).toISOString(),
        }
      : null,
    canRequestRefund: !refund && canRequestRefund(order),
    refundUntil: refundDeadline(order)?.toISOString() ?? null,
    refundDestination: order.userId ? "BALANCE" : "TRANSFER",
    refundProof: order.phone ? "PHONE" : "EMAIL",
  };
}
