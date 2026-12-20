import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import type { PriceTier, ResellerAppStatus, WalletAdjustStatus } from "@/generated/prisma/enums";
import { maskPhone } from "@/lib/orders/rules";

import type { Actor } from "../audit";
import { listResult, paging, searchTerm, type ListQuery } from "../catalog/common";
import { db } from "../db";
import { assertCan, can } from "../policy";

const VALID_TIERS: readonly PriceTier[] = ["PUBLIC", "MEMBER", "RESELLER"];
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

  const tierFilter =
    f.tier && VALID_TIERS.includes(f.tier as PriceTier) ? (f.tier as PriceTier) : undefined;

  const where: Prisma.UserWhereInput = {
    ...(tierFilter && { tier: tierFilter }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        ...(showFullPhone ? [{ phone: { contains: q, mode: "insensitive" as const } }] : []),
      ],
    }),
  };

  const [rows, total] = await Promise.all([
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
  ]);

  return listResult(
    rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      emailVerified: u.emailVerified,
      phone: showFullPhone ? u.phone : maskPhone(u.phone),
      tier: u.tier,
      balance: u.wallet?.balance ?? 0n,
      pointBalance: u.pointBalance,
      orderCount: u._count.orders,
      createdAt: u.createdAt,
    })),
    total,
    page,
  );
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
