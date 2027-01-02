import "server-only";

import { randomUUID } from "node:crypto";

import { Prisma } from "@/generated/prisma/client";
import type { AlertSeverity } from "@/generated/prisma/enums";

import { ensureAdminAlert } from "../alerts";
import { db } from "../db";
import { dbTable } from "../db-table";
import { clientIp } from "../client-ip";

/**
 * Riwayat keamanan (D-077): percobaan masuk yang gagal, pemindai celah, webhook palsu, dan
 * sejenisnya. Kejadian dikumpulkan di memori lalu ditulis berkelompok, digabung per jenis + IP +
 * sasaran + jam, sehingga banjir permintaan tidak ikut membanjiri database.
 */
export const SECURITY_TYPES = {
  LOGIN_FAILED: "WARNING",
  CMS_LOGIN_FAILED: "CRITICAL",
  CMS_LOGIN: "INFO",
  TWO_FACTOR_FAILED: "WARNING",
  PIN_FAILED: "WARNING",
  PIN_LOCKED: "WARNING",
  CAPTCHA_FAILED: "INFO",
  RATE_LIMITED: "WARNING",
  BLACKLIST_BLOCKED: "WARNING",
  ORDER_TOKEN_INVALID: "WARNING",
  WEBHOOK_REJECTED: "CRITICAL",
  API_KEY_REJECTED: "WARNING",
  WORKER_SECRET_REJECTED: "CRITICAL",
  PROBE: "WARNING",
  INJECTION: "CRITICAL",
} as const satisfies Record<string, AlertSeverity>;

export type SecurityEventType = keyof typeof SECURITY_TYPES;

type Entry = {
  type: SecurityEventType;
  ip: string;
  path: string;
  method: string;
  userAgent: string;
  detail: string;
  hour: Date;
  count: number;
  firstSeen: Date;
  lastSeen: Date;
};

const FLUSH_MS = 2_000;
const MAX_BUFFER = 1_000;
/** Jumlah kejadian (selain INFO) dari satu IP dalam satu jam yang memicu peringatan. */
const ALERT_PER_HOUR = 50;

const buffer = new Map<string, Entry>();
let timer: ReturnType<typeof setTimeout> | null = null;

const printable = (v: string, max: number) => v.replace(/[^\x20-\x7e]/g, "?").slice(0, max);

/** Catat tanpa menunggu: tidak pernah memperlambat atau menggagalkan permintaan. */
export function recordSecurityEvent(
  type: SecurityEventType,
  input: {
    ip: string;
    path: string;
    method?: string;
    userAgent?: string | null;
    detail?: string;
  },
  now = new Date(),
): void {
  const ip = printable(input.ip || "unknown", 64);
  const path = printable(input.path, 160);
  const hour = new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000);
  const key = `${type}|${ip}|${path}|${hour.getTime()}`;
  const seen = buffer.get(key);
  if (seen) {
    seen.count += 1;
    seen.lastSeen = now;
    return;
  }
  // Serangan dari sangat banyak alamat: yang baru dilewati, yang sudah tercatat tetap dihitung.
  if (buffer.size >= MAX_BUFFER) return;
  buffer.set(key, {
    type,
    ip,
    path,
    method: printable(input.method ?? "", 10),
    userAgent: printable(input.userAgent ?? "", 200),
    detail: printable(input.detail ?? "", 200),
    hour,
    count: 1,
    firstSeen: now,
    lastSeen: now,
  });
  if (!timer) {
    timer = setTimeout(() => {
      timer = null;
      flushSecurityEvents().catch((err) => console.error("security events:", err));
    }, FLUSH_MS);
    timer.unref?.();
  }
}

/** Versi untuk route & aksi: alamat dan browser diambil dari header permintaan. */
export function reportRequest(
  type: SecurityEventType,
  headers: Headers,
  path: string,
  detail = "",
  method = "POST",
): void {
  recordSecurityEvent(type, {
    ip: clientIp(headers),
    path,
    method,
    userAgent: headers.get("user-agent"),
    detail,
  });
}

/** Tulis isi memori sekarang juga (dipakai timer & tes). */
export async function flushSecurityEvents(): Promise<number> {
  const batch = [...buffer.values()];
  buffer.clear();
  if (batch.length === 0) return 0;
  const table = dbTable("SecurityEvent");
  const severityType = dbTable("AlertSeverity");
  for (let i = 0; i < batch.length; i += 100) {
    const values = batch
      .slice(i, i + 100)
      .map(
        (e) =>
          Prisma.sql`(${randomUUID()}, ${e.type}, ${SECURITY_TYPES[e.type]}::${severityType}, ${e.ip}, ${e.path}, ${e.method}, ${e.userAgent}, ${e.detail}, ${e.hour}, ${e.count}, ${e.firstSeen}, ${e.lastSeen})`,
      );
    await db.$executeRaw(Prisma.sql`
      INSERT INTO ${table} AS s ("id", "type", "severity", "ip", "path", "method", "userAgent", "detail", "hour", "count", "firstSeen", "lastSeen")
      VALUES ${Prisma.join(values)}
      ON CONFLICT ("type", "ip", "path", "hour") DO UPDATE
      SET "count" = s."count" + EXCLUDED."count",
          "lastSeen" = GREATEST(s."lastSeen", EXCLUDED."lastSeen")`);
  }
  await alertNoisyIps(batch);
  return batch.length;
}

async function alertNoisyIps(batch: readonly Entry[]): Promise<void> {
  const ips = [
    ...new Set(batch.filter((e) => SECURITY_TYPES[e.type] !== "INFO").map((e) => e.ip)),
  ].slice(0, 50);
  if (ips.length === 0) return;
  const since = new Date(Date.now() - 3_600_000);
  const totals = await db.securityEvent.groupBy({
    by: ["ip"],
    where: { ip: { in: ips }, lastSeen: { gte: since }, severity: { not: "INFO" } },
    _sum: { count: true },
  });
  for (const t of totals) {
    const count = t._sum.count ?? 0;
    if (count < ALERT_PER_HOUR) continue;
    // Sudah ditutup admin dalam 6 jam terakhir → jangan langsung muncul lagi.
    const handled = await db.adminAlert.findFirst({
      where: {
        type: "SECURITY_ATTACK",
        entityId: t.ip,
        resolvedAt: { gte: new Date(Date.now() - 6 * 3_600_000) },
      },
      select: { id: true },
    });
    if (handled) continue;
    await ensureAdminAlert(db, {
      type: "SECURITY_ATTACK",
      severity: "CRITICAL",
      entity: "Ip",
      entityId: t.ip,
      title: `Aktivitas mencurigakan dari ${t.ip}`,
      message: `${count} percobaan dalam satu jam. Buka Keamanan › Riwayat serangan.`,
    });
  }
}

/** Nama masuk tersamar: cukup untuk mengenali akun yang diserang, tanpa menyimpan utuh. */
export function maskLogin(login: string): string {
  const v = login.trim();
  const at = v.indexOf("@");
  if (at > 0) return `${v.slice(0, 2)}***${v.slice(at)}`;
  return v.length <= 4 ? "***" : `${v.slice(0, 3)}***${v.slice(-2)}`;
}
