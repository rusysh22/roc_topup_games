import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  addSavedId,
  deleteSavedId,
  listSavedIds,
  MAX_GAME_IDS,
  renameSavedId,
} from "@/server/account/game-ids";
import type { Actor } from "@/server/audit";
import { saveAccountSchema } from "@/server/catalog/account-schemas";
import { saveCategory } from "@/server/catalog/categories";
import { saveGame } from "@/server/catalog/games";
import { listCmsUsers, saveCmsUser } from "@/server/cms-users";
import { db } from "@/server/db";
import { ForbiddenError } from "@/server/policy";
import { resolveCmsAccess } from "@/server/session";
import { currentSession, type CurrentSession } from "@/server/user-session";

/**
 * Integrasi Batch 04: ID game tersimpan terisolasi per pengguna, Pengguna CMS (izin Owner,
 * guard diri sendiri & Owner terakhir, audit, undangan), dan gerbang akses CMS
 * (tautan email terverifikasi, 2FA wajib, sesi 12 jam). Sesi Better Auth di-mock —
 * yang diuji adalah aturan aplikasi di atasnya. Schema `rd_test`.
 */

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/server/user-session", () => ({ currentSession: vi.fn() }));

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

async function makeUser(
  over: { email?: string; emailVerified?: boolean; twoFactor?: boolean } = {},
) {
  const id = `u-${uid()}`;
  return db.user.create({
    data: {
      id,
      email: over.email ?? `${id}@example.test`,
      name: `Pengguna ${id}`,
      emailVerified: over.emailVerified ?? true,
      twoFactorEnabled: over.twoFactor ?? false,
    },
  });
}

function sessionOf(
  user: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean | null;
  },
  createdAt = new Date(),
): CurrentSession {
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      phone: "",
      tier: "PUBLIC",
      twoFactorEnabled: Boolean(user.twoFactorEnabled),
      createdAt: new Date(),
    },
    session: { id: `s-${uid()}`, createdAt, expiresAt: new Date(Date.now() + 86_400_000) },
  };
}

const mockedSession = vi.mocked(currentSession);

// ------------------------------------------------------------------ ID game tersimpan

describe("ID game tersimpan (ACC-04)", () => {
  const owner: Actor = { id: "owner-ids", name: "Owner Tes", role: "OWNER" };
  let gameSlug = "";

  beforeAll(async () => {
    const cat = await saveCategory(owner, null, {
      slug: `c-${uid()}`,
      nameId: "Games",
      active: "on",
    });
    if (!cat.ok) throw new Error(JSON.stringify(cat.errors));
    const schema = await saveAccountSchema(owner, null, {
      name: `S-${uid()}`,
      fields: [{ key: "userId", labelId: "User ID", type: "number" }],
    });
    if (!schema.ok) throw new Error(JSON.stringify(schema.errors));
    gameSlug = `g-${uid()}`;
    const game = await saveGame(owner, null, {
      slug: gameSlug,
      nameId: "Game Tes",
      categoryId: cat.id,
      deliveryType: "AUTO",
      status: "ACTIVE",
      accountSchemaId: schema.id,
    });
    if (!game.ok) throw new Error(JSON.stringify(game.errors));
  });

  it("milik satu pengguna tidak terlihat, tidak bisa diubah/dihapus pengguna lain", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const res = await addSavedId(a.id, {
      gameRef: gameSlug,
      label: "Main",
      values: { userId: "12345" },
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(await listSavedIds(a.id)).toHaveLength(1);
    expect(await listSavedIds(b.id)).toHaveLength(0);
    expect(await renameSavedId(b.id, res.value.id, "Diambil")).toEqual({
      ok: false,
      error: "notFound",
    });
    expect(await deleteSavedId(b.id, res.value.id)).toEqual({ ok: false, error: "notFound" });
    expect((await listSavedIds(a.id))[0]?.label).toBe("Main");
  });

  it("duplikat dikembalikan (bukan dibuat ulang); validasi skema; batas 20", async () => {
    const a = await makeUser();
    const first = await addSavedId(a.id, { gameRef: gameSlug, label: "", values: { userId: "1" } });
    const again = await addSavedId(a.id, {
      gameRef: gameSlug,
      label: "Lagi",
      values: { userId: "1" },
    });
    expect(first.ok && again.ok && again.value.id === first.value.id && !again.value.created).toBe(
      true,
    );
    expect(
      await addSavedId(a.id, { gameRef: gameSlug, label: "x", values: { userId: "abc" } }),
    ).toEqual({
      ok: false,
      error: "invalidFields",
    });
    for (let i = 2; i <= MAX_GAME_IDS; i++) {
      const r = await addSavedId(a.id, {
        gameRef: gameSlug,
        label: "",
        values: { userId: String(i) },
      });
      expect(r.ok).toBe(true);
    }
    expect(
      await addSavedId(a.id, { gameRef: gameSlug, label: "", values: { userId: "999" } }),
    ).toEqual({
      ok: false,
      error: "limit",
    });
  });
});

// ------------------------------------------------------------------ Pengguna CMS

describe("Pengguna CMS (09 §5)", () => {
  let outbox = "";
  let ownerA: Actor;
  let ownerB: Actor;

  beforeAll(async () => {
    outbox = mkdtempSync(path.join(tmpdir(), "rd-mail-"));
    process.env.MAIL_OUTBOX_DIR = outbox;
    // Pastikan hanya dua Owner aktif yang dikenal tes ini.
    await db.cmsUser.updateMany({ where: { role: "OWNER" }, data: { active: false } });
    const a = await db.cmsUser.create({
      data: { email: `owner-a-${uid()}@example.test`, name: "Owner A", role: "OWNER" },
    });
    const b = await db.cmsUser.create({
      data: { email: `owner-b-${uid()}@example.test`, name: "Owner B", role: "OWNER" },
    });
    ownerA = { id: a.id, name: a.name, role: "OWNER" };
    ownerB = { id: b.id, name: b.name, role: "OWNER" };
  });

  afterAll(() => {
    delete process.env.MAIL_OUTBOX_DIR;
    rmSync(outbox, { recursive: true, force: true });
  });

  it("hanya Owner: peran lain ditolak di server", async () => {
    const ops: Actor = { id: "ops-x", name: "Ops", role: "OPS" };
    await expect(listCmsUsers(ops)).rejects.toBeInstanceOf(ForbiddenError);
    expect(
      await saveCmsUser(ops, null, { email: "x@example.test", name: "X", role: "CS" }, "id"),
    ).toEqual({ ok: false, errors: { _form: "forbidden" } });
  });

  it("undang: email dinormalisasi, unik, diaudit, email undangan terkirim", async () => {
    const email = `Undang-${uid()}@Example.TEST`;
    const res = await saveCmsUser(
      ownerA,
      null,
      { email, name: "Tim CS", role: "CS", active: "on" },
      "id",
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const row = await db.cmsUser.findUniqueOrThrow({ where: { id: res.id } });
    expect(row.email).toBe(email.toLowerCase());
    expect(row.userId).toBeNull();
    const audit = await db.auditLog.findFirst({ where: { entity: "CmsUser", entityId: res.id } });
    expect(audit?.action).toBe("create");
    expect(audit?.actorId).toBe(ownerA.id);

    const mail = readdirSync(outbox)
      .map(
        (f) =>
          JSON.parse(readFileSync(path.join(outbox, f), "utf8")) as { to: string; text: string },
      )
      .find((m) => m.to === row.email);
    expect(mail?.text).toContain("/id/cms/login");

    const dup = await saveCmsUser(
      ownerA,
      null,
      { email: email.toUpperCase(), name: "Lagi", role: "CS" },
      "id",
    );
    expect(dup).toEqual({ ok: false, errors: { email: "taken" } });
    expect(
      await saveCmsUser(ownerA, null, { email: "bukan-email", name: "X", role: "CS" }, "id"),
    ).toEqual({
      ok: false,
      errors: { email: "email" },
    });
  });

  it("guard: tidak bisa ubah peran / nonaktifkan diri sendiri", async () => {
    expect(
      await saveCmsUser(ownerA, ownerA.id, { name: "Owner A", role: "OPS", active: "on" }, "id"),
    ).toEqual({
      ok: false,
      errors: { role: "selfRole" },
    });
    expect(await saveCmsUser(ownerA, ownerA.id, { name: "Owner A", role: "OWNER" }, "id")).toEqual({
      ok: false,
      errors: { active: "selfActive" },
    });
  });

  it("guard: Owner aktif terakhir tidak bisa diturunkan/dinonaktifkan; perubahan diaudit", async () => {
    // A menonaktifkan B (masih ada A) → boleh, tercatat "deactivate".
    const off = await saveCmsUser(ownerA, ownerB.id, { name: "Owner B", role: "OWNER" }, "id");
    expect(off.ok).toBe(true);
    const audit = await db.auditLog.findFirst({
      where: { entity: "CmsUser", entityId: ownerB.id },
      orderBy: { createdAt: "desc" },
    });
    expect(audit?.action).toBe("deactivate");
    // Pelaku lain (Owner yang sudah nonaktif dipakai sebagai aktor uji) mencoba menurunkan A,
    // Owner aktif terakhir → ditolak.
    expect(
      await saveCmsUser(ownerB, ownerA.id, { name: "Owner A", role: "CS", active: "on" }, "id"),
    ).toEqual({
      ok: false,
      errors: { role: "lastOwner" },
    });
  });
});

// ------------------------------------------------------------------ Gerbang akses CMS

describe("akses CMS dari sesi Better Auth", () => {
  beforeEach(() => mockedSession.mockReset());

  it("tanpa sesi → signedOut", async () => {
    mockedSession.mockResolvedValue(null);
    expect(await resolveCmsAccess()).toEqual({ status: "signedOut" });
  });

  it("undangan ditautkan lewat email terverifikasi; tanpa 2FA → needs2fa; dengan 2FA → ok", async () => {
    const email = `tim-${uid()}@example.test`;
    const cms = await db.cmsUser.create({ data: { email, name: "Tim", role: "CONTENT" } });
    const user = await makeUser({ email, twoFactor: false });

    mockedSession.mockResolvedValue(sessionOf(user));
    expect(await resolveCmsAccess()).toEqual({ status: "needs2fa" });
    expect((await db.cmsUser.findUniqueOrThrow({ where: { id: cms.id } })).userId).toBe(user.id);

    mockedSession.mockResolvedValue(sessionOf({ ...user, twoFactorEnabled: true }));
    const ok = await resolveCmsAccess();
    expect(ok).toMatchObject({ status: "ok", actor: { id: cms.id, role: "CONTENT" } });
  });

  it("email belum terverifikasi → tidak ditautkan, tanpa akses", async () => {
    const email = `unverified-${uid()}@example.test`;
    const cms = await db.cmsUser.create({ data: { email, name: "Belum", role: "CS" } });
    const user = await makeUser({ email, emailVerified: false, twoFactor: true });
    mockedSession.mockResolvedValue(sessionOf(user));
    expect(await resolveCmsAccess()).toEqual({ status: "noAccess", email });
    expect((await db.cmsUser.findUniqueOrThrow({ where: { id: cms.id } })).userId).toBeNull();
  });

  it("CmsUser nonaktif → tanpa akses; sesi > 12 jam → expired", async () => {
    const email = `nonaktif-${uid()}@example.test`;
    const user = await makeUser({ email, twoFactor: true });
    const cms = await db.cmsUser.create({
      data: { email, name: "Nonaktif", role: "OPS", active: false, userId: user.id },
    });
    mockedSession.mockResolvedValue(sessionOf(user));
    expect(await resolveCmsAccess()).toEqual({ status: "noAccess", email });

    await db.cmsUser.update({ where: { id: cms.id }, data: { active: true } });
    const old = new Date(Date.now() - 13 * 60 * 60 * 1000);
    mockedSession.mockResolvedValue(sessionOf(user, old));
    expect(await resolveCmsAccess()).toEqual({ status: "expired" });
  });

  it("akun lain dengan email sama tidak bisa merebut undangan yang sudah tertaut", async () => {
    const email = `rebut-${uid()}@example.test`;
    const first = await makeUser({ email, twoFactor: true });
    await db.cmsUser.create({ data: { email, name: "Asli", role: "OWNER", userId: first.id } });
    const other = await makeUser({ email: `lain-${uid()}@example.test`, twoFactor: true });
    mockedSession.mockResolvedValue(sessionOf({ ...other, email }));
    expect(await resolveCmsAccess()).toEqual({ status: "noAccess", email });
  });
});
