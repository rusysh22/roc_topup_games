import "server-only";

import { normalizePhoneIntl } from "@/lib/checkout/account";
import type { Prisma } from "@/generated/prisma/client";
import type { ResellerAppStatus, WalletAdjustStatus } from "@/generated/prisma/enums";
import { maskPhone } from "@/lib/orders/rules";

import { writeAudit, type Actor } from "../audit";
import { listResult, NotFoundError, paging, searchTerm, type ListQuery } from "../catalog/common";
import { isTier } from "../catalog/pricing";
import { db } from "../db";
import { assertCan, can } from "../policy";

const VALID_ADJUST_STATUS: readonly WalletAdjustStatus[] = ["PENDING", "APPROVED", "REJECTED"];
const VALID_RESELLER_STATUS: readonly ResellerAppStatus[] = [
  "PENDING",
  "AWAITING_PAYMENT",
  "APPROVED",
  "REJECTED",
];

export async function listCmsCustomers(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "orders.view");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const showFullPhone = can(actor.role, "orders.viewFullPhone");

  const tierFilter = isTier(f.tier) ? f.tier : undefined;

  const where: Prisma.UserWhereInput = {
    ...(tierFilter && { tier: tierFilter }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        // R12: nomor HP terenkripsi → cari nomor lengkap (08… / 62… / +62…) lewat sidik.
        ...(showFullPhone && searchPhone(q) ? [{ phone: searchPhone(q)! }] : []),
      ],
    }),
  };

  const [rows, total, sums] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take,
      include: {
        wallet: { select: { balance: true } },
        _count: { select: { orders: true } },
      },
    }),
    db.user.count({ where }),
    db.user.aggregate({ where, _sum: { pointBalance: true } }),
  ]);

  const list = listResult(
    rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      emailVerified: u.emailVerified,
      phone: showFullPhone ? u.phone : maskPhone(u.phone),
      tier: u.tier,
      internal: u.internal,
      balance: u.wallet?.balance ?? 0n,
      pointBalance: u.pointBalance,
      orderCount: u._count.orders,
      createdAt: u.createdAt,
    })),
    total,
    page,
  );
  /** Jumlah poin semua pelanggan yang cocok dengan pencarian & filter (bukan hanya halaman ini). */
  return { ...list, totalPoints: sums._sum.pointBalance ?? 0 };
}

export async function getCmsCustomer(actor: Actor, userId: string) {
  assertCan(actor.role, "orders.view");
  const showFullPhone = can(actor.role, "orders.viewFullPhone");
  const u = await db.user.findUnique({
    where: { id: userId },
    include: {
      wallet: { select: { balance: true } },
      walletEntries: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 30 },
      pointEntries: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 30 },
      walletAdjustRequests: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          requestedBy: { select: { name: true, role: true } },
          reviewedBy: { select: { name: true, role: true } },
        },
      },
      resellerApplications: { orderBy: { createdAt: "desc" }, take: 5 },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, invoice: true, status: true, total: true, createdAt: true },
      },
    },
  });
  if (!u) return null;
  return {
    ...u,
    phone: showFullPhone ? u.phone : maskPhone(u.phone),
    balance: u.wallet?.balance ?? 0n,
  };
}

export async function listCmsWalletAdjustments(actor: Actor, query: ListQuery = {}) {
  if (!can(actor.role, "wallet.adjust.request") && !can(actor.role, "wallet.adjust.approve")) {
    assertCan(actor.role, "wallet.adjust.request");
  }
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const statusFilter =
    f.status && VALID_ADJUST_STATUS.includes(f.status as WalletAdjustStatus)
      ? (f.status as WalletAdjustStatus)
      : undefined;

  const where: Prisma.WalletAdjustRequestWhereInput = {
    ...(statusFilter && { status: statusFilter }),
    ...(q && {
      OR: [
        { user: { name: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { reason: { contains: q, mode: "insensitive" } },
      ],
    }),
  };

  const [rows, total] = await Promise.all([
    db.walletAdjustRequest.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      skip,
      take,
      include: {
        user: { select: { id: true, name: true, email: true } },
        requestedBy: { select: { id: true, name: true, role: true } },
        reviewedBy: { select: { id: true, name: true, role: true } },
      },
    }),
    db.walletAdjustRequest.count({ where }),
  ]);

  return listResult(rows, total, page);
}

export async function listCmsResellerApps(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "catalog.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const statusFilter =
    f.status && VALID_RESELLER_STATUS.includes(f.status as ResellerAppStatus)
      ? (f.status as ResellerAppStatus)
      : undefined;

  const where: Prisma.ResellerApplicationWhereInput = {
    ...(statusFilter && { status: statusFilter }),
    ...(q && {
      OR: [
        { user: { name: { contains: q, mode: "insensitive" } } },
        { user: { email: { contains: q, mode: "insensitive" } } },
        { note: { contains: q, mode: "insensitive" } },
      ],
    }),
  };

  const [rows, total] = await Promise.all([
    db.resellerApplication.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take,
      include: {
        user: { select: { id: true, name: true, email: true, tier: true } },
        reviewedBy: { select: { id: true, name: true } },
      },
    }),
    db.resellerApplication.count({ where }),
  ]);

  return listResult(rows, total, page);
}

/**
 * Poin pengguna (feedback klien, OI-18): dapat / pakai / kedaluwarsa / sisa per akun.
 * "Dipakai" = penukaran dikurangi poin yang dikembalikan saat order batal (ADJUST ORDER_RELEASE).
 */
export async function listCmsPointBalances(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "orders.view");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const where: Prisma.UserWhereInput = {
    pointEntries: { some: {} },
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ],
    }),
  };
  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: [{ pointBalance: "desc" }, { createdAt: "desc" }],
      skip,
      take,
      select: { id: true, name: true, email: true, tier: true, pointBalance: true },
    }),
    db.user.count({ where }),
  ]);
  const sums = users.length
    ? await db.pointEntry.groupBy({
        by: ["userId", "type", "refType"],
        where: { userId: { in: users.map((u) => u.id) } },
        _sum: { points: true },
      })
    : [];
  const agg = new Map<
    string,
    { earned: number; used: number; expired: number; adjusted: number }
  >();
  for (const u of users) agg.set(u.id, { earned: 0, used: 0, expired: 0, adjusted: 0 });
  for (const s of sums) {
    const a = agg.get(s.userId);
    if (!a) continue;
    const pts = s._sum.points ?? 0;
    if (s.type === "EARN") a.earned += pts;
    else if (s.type === "REDEEM") a.used += -pts;
    else if (s.type === "EXPIRE") a.expired += -pts;
    else if (s.refType === "ORDER_RELEASE") a.used -= pts;
    else a.adjusted += pts;
  }
  return listResult(
    users.map((u) => ({ ...u, ...agg.get(u.id)! })),
    total,
    page,
  );
}

/** Daftar redeem kode promo (feedback klien, OI-18). */
export async function listCmsPromoRedemptions(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "promos.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const status =
    f.status && ["RESERVED", "USED", "RELEASED"].includes(f.status)
      ? (f.status as "RESERVED")
      : undefined;
  const where: Prisma.PromoRedemptionWhereInput = {
    ...(status && { status }),
    ...(f.promo && { promoId: f.promo }),
    ...(q && {
      OR: [
        { promo: { code: { contains: q, mode: "insensitive" } } },
        { order: { invoice: { contains: q, mode: "insensitive" } } },
        { order: { email: { contains: q, mode: "insensitive" } } },
      ],
    }),
  };
  const [rows, total] = await Promise.all([
    db.promoRedemption.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take,
      include: {
        promo: { select: { id: true, code: true } },
        order: {
          select: {
            id: true,
            invoice: true,
            status: true,
            email: true,
            total: true,
            user: { select: { name: true } },
          },
        },
      },
    }),
    db.promoRedemption.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export class CustomerConflictError extends Error {
  constructor(readonly field: "email" | "phone") {
    super(`conflict:${field}`);
  }
}

/**
 * Edit profil pelanggan dari CMS (feedback klien): nama, email, WhatsApp, level (tier).
 * Izin `customers.manage`. Email berubah → status verifikasi direset & sesi dicabut.
 */
export async function updateCmsCustomer(
  actor: Actor,
  userId: string,
  input: { name: string; email: string; phone: string; tier: string },
) {
  assertCan(actor.role, "customers.manage");
  if (!isTier(input.tier)) throw new Error("tier");
  const tier = input.tier;
  return db.$transaction(async (tx) => {
    const before = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, phone: true, tier: true, emailVerified: true },
    });
    if (!before) throw new NotFoundError();
    const emailChanged = before.email !== input.email;
    if (emailChanged) {
      const dup = await tx.user.findFirst({
        where: { email: input.email, id: { not: userId } },
        select: { id: true },
      });
      if (dup) throw new CustomerConflictError("email");
    }
    if (input.phone && input.phone !== before.phone) {
      const dup = await tx.user.findFirst({
        where: { phone: input.phone, id: { not: userId } },
        select: { id: true },
      });
      if (dup) throw new CustomerConflictError("phone");
    }
    const after = await tx.user.update({
      where: { id: userId },
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        tier,
        ...(emailChanged && { emailVerified: false }),
      },
      select: { id: true, name: true, email: true, phone: true, tier: true, emailVerified: true },
    });
    if (emailChanged) await tx.session.deleteMany({ where: { userId } });
    await writeAudit(tx, actor, {
      action: "update",
      entity: "User",
      entityId: userId,
      before,
      after,
    });
    return after;
  });
}

/** Kata kunci CMS yang berupa nomor HP lengkap → digit E.164 (untuk pencarian persis). */
function searchPhone(q: string): string | null {
  const digits = q.replace(/[^\d+]/g, "");
  if (digits.replace(/\D/g, "").length < 8) return null;
  return (
    normalizePhoneIntl("62", digits) ??
    normalizePhoneIntl(digits.replace(/^\+/, "").slice(0, 2), digits)
  );
}
