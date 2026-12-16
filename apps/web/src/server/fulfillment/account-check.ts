import "server-only";

import { validateAccount, type AccountFieldRule } from "@/lib/checkout/account";

import { readFields } from "../catalog/account-schemas";
import { db } from "../db";

import { sandboxFake } from "./sandbox-fake";
import type { AccountChecker } from "./types";

/**
 * Cek nickname akun game lewat supplier utama game (02 CHK-03, 05 §cek ID).
 * - Hasil pasti (ditemukan / tidak) di-cache 10 menit per (game, data akun).
 * - Respons mentah supplier tidak pernah diteruskan: hanya status + nickname.
 * - Supplier tanpa cek ID, adapter tak dikenal, atau SANDBOX_FAKE di production → UNSUPPORTED,
 *   UI jatuh ke checkbox konfirmasi manual (bukan sukses palsu).
 */

export type AccountCheckResult =
  | { status: "FOUND"; nickname: string; sandbox: boolean }
  | { status: "NOT_FOUND" }
  | { status: "INVALID"; errors: Record<string, string> }
  | { status: "UNSUPPORTED" }
  | { status: "UNAVAILABLE" };

const ADAPTERS: Record<string, AccountChecker> = { SANDBOX_FAKE: sandboxFake };

function adapterFor(code: string): AccountChecker | null {
  const a = ADAPTERS[code];
  if (!a) return null;
  if (a.sandbox && process.env.NODE_ENV === "production") return null;
  return a;
}

const CACHE_MS = 10 * 60_000;
const CACHE_MAX = 1_000;
const TIMEOUT_MS = 8_000;
const cache = new Map<string, { result: AccountCheckResult; expires: number }>();

function cacheGet(key: string, now: number) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expires <= now) {
    cache.delete(key);
    return null;
  }
  return hit.result;
}

function cacheSet(key: string, result: AccountCheckResult, now: number) {
  if (cache.size >= CACHE_MAX) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(key, { result, expires: now + CACHE_MS });
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(t);
        reject(e instanceof Error ? e : new Error("adapter"));
      },
    );
  });
}

export async function checkAccount(
  slug: string,
  input: Record<string, unknown>,
  now = Date.now(),
): Promise<AccountCheckResult> {
  const game = await db.game.findFirst({
    where: { slug, status: "ACTIVE", category: { active: true } },
    select: {
      id: true,
      slug: true,
      supportsIdCheck: true,
      accountSchema: { select: { fields: true } },
    },
  });
  if (!game) return { status: "UNSUPPORTED" };

  const rules: AccountFieldRule[] = game.accountSchema
    ? readFields(game.accountSchema.fields).map((f) => ({
        key: f.key,
        type: f.type,
        regex: f.regex,
        options: f.options
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean),
      }))
    : [];
  if (!game.supportsIdCheck || rules.length === 0) return { status: "UNSUPPORTED" };

  const { ok, values, errors } = validateAccount(rules, input);
  if (!ok) return { status: "INVALID", errors };

  const link = await db.skuSupplier.findFirst({
    where: { active: true, supplier: { active: true }, sku: { gameId: game.id, active: true } },
    orderBy: { priority: "asc" },
    select: { supplier: { select: { adapter: true } } },
  });
  const adapter = link ? adapterFor(link.supplier.adapter) : null;
  if (!adapter) return { status: "UNSUPPORTED" };

  const key = `${game.slug}|${rules.map((r) => values[r.key]).join("|")}`;
  const cached = cacheGet(key, now);
  if (cached) return cached;

  let result: AccountCheckResult;
  try {
    const res = await withTimeout(adapter.checkAccount(game.slug, values), TIMEOUT_MS);
    const nickname = typeof res.nickname === "string" ? res.nickname.trim().slice(0, 40) : "";
    // Sebagian supplier hanya mengonfirmasi ID valid tanpa nickname → tetap FOUND (nickname "").
    result = res.ok
      ? { status: "FOUND", nickname, sandbox: adapter.sandbox }
      : { status: "NOT_FOUND" };
  } catch {
    // Gangguan supplier tidak di-cache: percobaan berikutnya boleh berhasil.
    return { status: "UNAVAILABLE" };
  }
  cacheSet(key, result, now);
  return result;
}
