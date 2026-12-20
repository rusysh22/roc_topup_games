import "server-only";

import type { ArtIndex, L10n } from "@/components/store/types";
import { validateAccount, type AccountFieldRule } from "@/lib/checkout/account";

import { readFields } from "../catalog/account-schemas";
import { artFor } from "../catalog/storefront";
import { db } from "../db";
import { mediaUrl } from "../storage";

/**
 * ID game tersimpan (ACC-04, CHK-04). SETIAP query menyertakan `userId` pemilik → pengguna
 * tidak pernah bisa membaca/mengubah ID milik orang lain walau menebak id baris (IDOR).
 * Maks 20 per pengguna; batas ditegakkan di dalam transaksi dengan row lock pada `User`
 * agar dua permintaan paralel tidak bisa melewati batas.
 */

export const MAX_GAME_IDS = 20;
export const LABEL_MAX = 40;

export type SavedIdField = { key: string; label: L10n; value: string };

export type SavedId = {
  id: string;
  label: string;
  nickname: string;
  game: {
    id: string;
    slug: string;
    name: L10n;
    initials: string;
    art: ArtIndex;
    coverUrl?: string;
  };
  fields: SavedIdField[];
  /** Nilai mentah per kunci field (untuk prefill checkout). */
  values: Record<string, string>;
  createdAt: Date;
};

export type SaveableGame = {
  id: string;
  slug: string;
  name: L10n;
  fields: Array<{
    key: string;
    label: L10n;
    type: "text" | "number" | "select";
    regex: string;
    placeholder: string;
    options: string[];
  }>;
};

export type GameIdError =
  "limit" | "gameNotFound" | "noFields" | "invalidFields" | "labelInvalid" | "notFound";

export type GameIdResult<T> = { ok: true; value: T } | { ok: false; error: GameIdError };

const l10n = (id: string, en: string): L10n => ({ id, en: en || id });

function rulesOf(fieldsJson: Parameters<typeof readFields>[0]) {
  return readFields(fieldsJson).map((f) => ({
    key: f.key,
    label: l10n(f.labelId, f.labelEn),
    type: f.type,
    regex: f.regex,
    placeholder: f.placeholder,
    options: f.options
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  }));
}

function asValues(json: unknown): Record<string, string> {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(json)) if (typeof v === "string") out[k] = v;
  return out;
}

export async function listSavedIds(userId: string, gameId?: string): Promise<SavedId[]> {
  const rows = await db.savedGameId.findMany({
    where: { userId, ...(gameId && { gameId }) },
    orderBy: { createdAt: "desc" },
    take: MAX_GAME_IDS,
    include: {
      game: {
        select: {
          id: true,
          slug: true,
          nameId: true,
          nameEn: true,
          initials: true,
          coverKey: true,
          accountSchema: { select: { fields: true } },
        },
      },
    },
  });
  return rows.map((r) => {
    const values = asValues(r.fields);
    const rules = r.game.accountSchema ? rulesOf(r.game.accountSchema.fields) : [];
    return {
      id: r.id,
      label: r.label,
      nickname: r.nickname,
      game: {
        id: r.game.id,
        slug: r.game.slug,
        name: l10n(r.game.nameId, r.game.nameEn),
        initials: r.game.initials,
        art: artFor(r.game.slug),
        coverUrl: mediaUrl(r.game.coverKey),
      },
      fields: rules.map((f) => ({ key: f.key, label: f.label, value: values[f.key] ?? "" })),
      values,
      createdAt: r.createdAt,
    };
  });
}

export async function countSavedIds(userId: string): Promise<number> {
  return db.savedGameId.count({ where: { userId } });
}

/** Game aktif yang punya skema data akun — pilihan di form "Tambah ID". */
export async function listSaveableGames(): Promise<SaveableGame[]> {
  const games = await db.game.findMany({
    where: { status: "ACTIVE", category: { active: true }, accountSchemaId: { not: null } },
    orderBy: [{ sortOrder: "asc" }, { nameId: "asc" }],
    select: {
      id: true,
      slug: true,
      nameId: true,
      nameEn: true,
      accountSchema: { select: { fields: true } },
    },
  });
  return games
    .map((g) => ({
      id: g.id,
      slug: g.slug,
      name: l10n(g.nameId, g.nameEn),
      fields: g.accountSchema ? rulesOf(g.accountSchema.fields) : [],
    }))
    .filter((g) => g.fields.length > 0);
}

function cleanLabel(raw: string, fallback: string): string | null {
  const label = raw.trim().replace(/\s+/g, " ");
  if (label.length > LABEL_MAX) return null;
  return label || fallback.slice(0, LABEL_MAX);
}

/**
 * Simpan ID. Input sama persis dengan ID yang sudah ada (game + nilai) → kembalikan yang lama
 * (tidak menggandakan). `gameRef` = id atau slug game.
 */
export async function addSavedId(
  userId: string,
  input: { gameRef: string; label: string; values: Record<string, unknown>; nickname?: string },
): Promise<GameIdResult<{ id: string; created: boolean }>> {
  const game = await db.game.findFirst({
    where: {
      OR: [{ id: input.gameRef }, { slug: input.gameRef }],
      status: "ACTIVE",
      category: { active: true },
    },
    select: { id: true, nameId: true, accountSchema: { select: { fields: true } } },
  });
  if (!game) return { ok: false, error: "gameNotFound" };
  const rules: AccountFieldRule[] = game.accountSchema
    ? rulesOf(game.accountSchema.fields).map((f) => ({
        key: f.key,
        type: f.type,
        regex: f.regex,
        options: f.options,
      }))
    : [];
  if (rules.length === 0) return { ok: false, error: "noFields" };
  const checked = validateAccount(rules, input.values);
  if (!checked.ok) return { ok: false, error: "invalidFields" };
  const label = cleanLabel(input.label, game.nameId);
  if (label === null) return { ok: false, error: "labelInvalid" };
  const nickname = (input.nickname ?? "").trim().slice(0, 64);

  return db.$transaction(async (tx) => {
    // Row lock pada pengguna: permintaan paralel milik pengguna yang sama antre di sini.
    await tx.user.update({ where: { id: userId }, data: { updatedAt: new Date() } });
    const existing = await tx.savedGameId.findMany({
      where: { userId, gameId: game.id },
      select: { id: true, fields: true },
    });
    const same = existing.find((e) => {
      const v = asValues(e.fields);
      return rules.every((r) => v[r.key] === checked.values[r.key]);
    });
    if (same) return { ok: true as const, value: { id: same.id, created: false } };
    const count = await tx.savedGameId.count({ where: { userId } });
    if (count >= MAX_GAME_IDS) return { ok: false as const, error: "limit" as const };
    const row = await tx.savedGameId.create({
      data: { userId, gameId: game.id, label, fields: checked.values, nickname },
      select: { id: true },
    });
    return { ok: true as const, value: { id: row.id, created: true } };
  });
}

export async function renameSavedId(
  userId: string,
  id: string,
  rawLabel: string,
): Promise<GameIdResult<null>> {
  const label = rawLabel.trim().replace(/\s+/g, " ");
  if (!label || label.length > LABEL_MAX) return { ok: false, error: "labelInvalid" };
  const res = await db.savedGameId.updateMany({ where: { id, userId }, data: { label } });
  return res.count === 1 ? { ok: true, value: null } : { ok: false, error: "notFound" };
}

export async function deleteSavedId(userId: string, id: string): Promise<GameIdResult<null>> {
  const res = await db.savedGameId.deleteMany({ where: { id, userId } });
  return res.count === 1 ? { ok: true, value: null } : { ok: false, error: "notFound" };
}
