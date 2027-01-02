import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { AlertSeverity } from "@/generated/prisma/enums";

import type { Actor } from "../audit";
import { listResult, paging, searchTerm, type ListQuery } from "../catalog/common";
import { db } from "../db";
import { dbTable } from "../db-table";
import { loadSealedRows, rowHash, SEAL_SOURCES, type SealSource } from "../integrity/seal";
import { runIntegrityCheck, type IntegrityIssue } from "../integrity/verify";
import { assertCan } from "../policy";
import { flushSecurityEvents, SECURITY_TYPES } from "../security/events";

import { wibDateString } from "./reports";

const DAY_MS = 86_400_000;
const SEVERITIES: readonly AlertSeverity[] = ["INFO", "WARNING", "CRITICAL"];

const PERIOD_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30 };

function sinceFilter(period: string | undefined): { gte: Date } | undefined {
  const days = PERIOD_DAYS[period ?? ""];
  return days ? { gte: new Date(Date.now() - days * DAY_MS) } : undefined;
}

/** Ringkasan keamanan 14 hari terakhir. Login CMS yang berhasil (INFO) tidak dihitung serangan. */
export async function getSecurityOverview(actor: Actor, now = new Date()) {
  assertCan(actor.role, "security.view");
  await flushSecurityEvents();
  const today = new Date(`${wibDateString(now)}T00:00:00+07:00`);
  const since = new Date(today.getTime() - 13 * DAY_MS);
  const dayAgo = new Date(now.getTime() - DAY_MS);
  const attack = { severity: { not: "INFO" as const } };

  const [daily, last24h, types, ips, logins, alerts, check] = await Promise.all([
    db.$queryRaw<{ key: string; count: number }[]>(Prisma.sql`
      SELECT to_char("hour" + interval '7 hours', 'YYYY-MM-DD') AS key, SUM("count")::int AS count
      FROM ${dbTable("SecurityEvent")}
      WHERE "hour" >= ${since} AND "severity" <> 'INFO' GROUP BY 1`),
    db.securityEvent.groupBy({
      by: ["severity"],
      where: { ...attack, lastSeen: { gte: dayAgo } },
      _sum: { count: true },
    }),
    db.securityEvent.groupBy({
      by: ["type"],
      where: { ...attack, hour: { gte: since } },
      _sum: { count: true },
      _max: { lastSeen: true },
      orderBy: { _sum: { count: "desc" } },
    }),
    db.securityEvent.groupBy({
      by: ["ip"],
      where: { ...attack, hour: { gte: since } },
      _sum: { count: true },
      _max: { lastSeen: true },
      orderBy: { _sum: { count: "desc" } },
      take: 10,
    }),
    db.securityEvent.findMany({
      where: { type: "CMS_LOGIN" },
      orderBy: { lastSeen: "desc" },
      take: 8,
      select: { id: true, ip: true, detail: true, userAgent: true, lastSeen: true },
    }),
    db.adminAlert.findMany({
      where: { resolvedAt: null, entity: { in: ["Ip", "Integrity"] } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    db.integrityCheck.findFirst({ orderBy: { finishedAt: "desc" } }),
  ]);
  const blocked = new Set(
    (
      await db.blacklistEntry.findMany({
        where: { kind: "IP", active: true, value: { in: ips.map((i) => i.ip) } },
        select: { value: true },
      })
    ).map((b) => b.value),
  );
  const byDay = new Map(daily.map((d) => [d.key, d.count]));
  const sum = (s: AlertSeverity) => last24h.find((r) => r.severity === s)?._sum.count ?? 0;
  return {
    last24h: sum("WARNING") + sum("CRITICAL"),
    critical24h: sum("CRITICAL"),
    series: Array.from({ length: 14 }, (_, i) => {
      const date = wibDateString(new Date(since.getTime() + i * DAY_MS));
      return { date, count: byDay.get(date) ?? 0 };
    }),
    types: types.map((r) => ({
      type: r.type,
      count: r._sum.count ?? 0,
      lastSeen: r._max.lastSeen ?? now,
    })),
    ips: ips.map((r) => ({
      ip: r.ip,
      count: r._sum.count ?? 0,
      lastSeen: r._max.lastSeen ?? now,
      blocked: blocked.has(r.ip),
    })),
    logins,
    alerts,
    check,
  };
}

/** Riwayat serangan lengkap (hanya baca; barisnya terkunci di database). */
export async function listSecurityEvents(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "security.view");
  await flushSecurityEvents();
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const type = query.filters?.type;
  const severity = SEVERITIES.find((s) => s === query.filters?.severity);
  const lastSeen = sinceFilter(query.filters?.period);
  const where: Prisma.SecurityEventWhereInput = {
    ...(q && {
      OR: [
        { ip: { contains: q } },
        { path: { contains: q, mode: "insensitive" } },
        { detail: { contains: q, mode: "insensitive" } },
        { userAgent: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(type && type in SECURITY_TYPES && { type }),
    ...(severity && { severity }),
    ...(lastSeen && { lastSeen }),
  };
  const [rows, total] = await Promise.all([
    db.securityEvent.findMany({
      where,
      orderBy: [{ lastSeen: "desc" }, { id: "asc" }],
      skip,
      take,
    }),
    db.securityEvent.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getIntegrityStatus(actor: Actor) {
  assertCan(actor.role, "security.view");
  const [checks, sealed] = await Promise.all([
    db.integrityCheck.findMany({ orderBy: { finishedAt: "desc" }, take: 30 }),
    db.integritySeal.groupBy({
      by: ["source"],
      _count: { _all: true },
      _max: { createdAt: true },
    }),
  ]);
  const bySource = new Map(sealed.map((s) => [s.source, s]));
  const issues = (checks[0]?.issues ?? []) as unknown as IntegrityIssue[];
  return {
    checks,
    issues,
    /** Temuan pada pesanan bisa langsung dibuka. */
    invoices: await invoicesOf(issues.filter((i) => i.source === "Order").map((i) => i.rowId)),
    sources: SEAL_SOURCES.map((source) => ({
      source,
      count: bySource.get(source)?._count._all ?? 0,
      lastSealed: bySource.get(source)?._max.createdAt ?? null,
    })),
  };
}

async function invoicesOf(ids: string[]): Promise<Map<string, string>> {
  const rows = await db.order.findMany({
    where: { id: { in: ids } },
    select: { id: true, invoice: true },
  });
  return new Map(rows.map((r) => [r.id, r.invoice]));
}

export async function runIntegrityCheckNow(actor: Actor) {
  assertCan(actor.role, "security.view");
  return runIntegrityCheck(`cms:${actor.id}`);
}

export type SealState = "VALID" | "CHANGED" | "PENDING";

/** Cocokkan baris dengan segelnya saat ditampilkan, bukan menunggu pemeriksaan harian. */
async function sealStates(source: SealSource, ids: string[]): Promise<Map<string, SealState>> {
  const [seals, rows] = await Promise.all([
    db.integritySeal.findMany({
      where: { source, rowId: { in: ids } },
      select: { rowId: true, rowHash: true },
    }),
    loadSealedRows(source, ids),
  ]);
  const sealOf = new Map(seals.map((s) => [s.rowId, s.rowHash]));
  return new Map(
    rows.map((r) => {
      const seal = sealOf.get(r.id);
      return [r.id, !seal ? "PENDING" : seal === rowHash(source, r) ? "VALID" : "CHANGED"];
    }),
  );
}

/** Jejak pesanan & pembayaran lintas pesanan, lengkap dengan keadaan segelnya. */
export async function listOrderTrail(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "audit.view");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const createdAt = sinceFilter(query.filters?.period);
  const type = query.filters?.type;
  const where: Prisma.OrderEventWhereInput = {
    ...(q && { order: { invoice: { contains: q, mode: "insensitive" } } }),
    ...(type && { type }),
    ...(createdAt && { createdAt }),
  };
  const [rows, total] = await Promise.all([
    db.orderEvent.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip,
      take,
      include: { order: { select: { invoice: true, total: true } } },
    }),
    db.orderEvent.count({ where }),
  ]);
  // Baris yang baru saja ditulis belum kebagian giliran job tiap menit.
  const states = await sealStates(
    "OrderEvent",
    rows.map((r) => r.id),
  );
  const names = await cmsNames(rows.map((r) => r.actor));
  return listResult(
    rows.map((r) => ({
      ...r,
      seal: states.get(r.id) ?? ("PENDING" as const),
      actorKind: r.actor.split(":")[0]!,
      actorName: names.get(r.actor) ?? "",
    })),
    total,
    page,
  );
}

async function cmsNames(actors: string[]): Promise<Map<string, string>> {
  const idOf = (actor: string) => actor.slice(4).split(":")[0]!;
  const cms = [...new Set(actors.filter((a) => a.startsWith("cms:")))];
  if (cms.length === 0) return new Map();
  const users = await db.cmsUser.findMany({
    where: { id: { in: cms.map(idOf) } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return new Map(cms.map((a) => [a, names.get(idOf(a)) ?? ""]));
}
