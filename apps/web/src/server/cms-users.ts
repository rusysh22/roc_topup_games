import "server-only";

import { z } from "zod";

import type { Prisma } from "@/generated/prisma/client";
import { codeLabel } from "@/i18n/codes";
import type { Locale } from "@/i18n/config";

import { writeAudit, type Actor } from "./audit";
import {
  FieldError,
  listResult,
  mutate,
  NotFoundError,
  paging,
  searchTerm,
  type ListQuery,
  type MutationResult,
} from "./catalog/common";
import { db } from "./db";
import { cmsInviteMail } from "./mail/templates";
import { deliverMail } from "./mail/transport";
import { assertCan } from "./policy";

/**
 * Pengguna CMS (09 §5, Batch 04) — hanya Owner (`cms.users.manage`).
 * - Undang = buat `CmsUser` berdasarkan email + kirim email undangan. Akun ditautkan saat
 *   orang itu pertama kali membuka CMS dengan akun beremail sama yang sudah terverifikasi.
 * - Email tidak bisa diubah setelah dibuat (mencegah pengalihan akses ke akun lain).
 * - Guard: tidak bisa mengubah peran / menonaktifkan diri sendiri; minimal satu Owner aktif.
 * - Setiap perubahan tercatat di audit dalam transaksi yang sama.
 */

const ROLES = ["OWNER", "OPS", "CS", "FINANCE", "CONTENT"] as const;

const bool = z.preprocess(
  (v) => v === true || v === "on" || v === "true" || v === "1",
  z.boolean(),
);
const name = z.preprocess((v) => v ?? "", z.string().trim().min(1, "required").max(60, "tooLong"));
const role = z.enum(ROLES, { error: "required" });

const createInput = z.object({
  email: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().toLowerCase() : ""),
    z.string().min(1, "required").max(254, "tooLong").email("email"),
  ),
  name,
  role,
  active: bool,
});
const updateInput = z.object({ name, role, active: bool });

const select = {
  id: true,
  email: true,
  name: true,
  role: true,
  active: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { twoFactorEnabled: true } },
} satisfies Prisma.CmsUserSelect;

export type CmsUserRow = Prisma.CmsUserGetPayload<{ select: typeof select }>;

export async function listCmsUsers(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "cms.users.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const f = query.filters ?? {};
  const where: Prisma.CmsUserWhereInput = {
    ...(q && {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(f.active === "yes" ? { active: true } : f.active === "no" ? { active: false } : {}),
    ...(f.role && (ROLES as readonly string[]).includes(f.role)
      ? { role: f.role as (typeof ROLES)[number] }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.cmsUser.findMany({
      where,
      select,
      orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }],
      skip,
      take,
    }),
    db.cmsUser.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getCmsUser(actor: Actor, id: string): Promise<CmsUserRow | null> {
  assertCan(actor.role, "cms.users.manage");
  return db.cmsUser.findUnique({ where: { id }, select });
}

export async function cmsUserIds(actor: Actor): Promise<string[]> {
  assertCan(actor.role, "cms.users.manage");
  const rows = await db.cmsUser.findMany({
    select: { id: true },
    orderBy: [{ active: "desc" }, { role: "asc" }, { name: "asc" }],
  });
  return rows.map((r) => r.id);
}

function appUrl(): string {
  return (process.env.APP_URL || process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

/** Undangan dikirim SETELAH commit; gagal kirim tidak membatalkan undangan (bisa diulang). */
async function sendInvite(actor: Actor, to: string, roleCode: string, locale: Locale) {
  try {
    await deliverMail(
      cmsInviteMail({
        to,
        inviter: actor.name,
        role: codeLabel("cmsRole", roleCode, locale),
        link: `${appUrl()}/${locale}/cms/login`,
        locale,
      }),
    );
  } catch (error) {
    console.warn(
      "[cms-users] undangan gagal dikirim:",
      error instanceof Error ? error.message : error,
    );
  }
}

export async function saveCmsUser(
  actor: Actor,
  id: string | null,
  raw: unknown,
  locale: Locale,
): Promise<MutationResult> {
  if (!id) {
    const result = await mutate(
      actor,
      "cms.users.manage",
      createInput,
      raw,
      (input) =>
        db.$transaction(async (tx) => {
          const row = await tx.cmsUser.create({ data: input });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "CmsUser",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }),
      "email",
    );
    if (result.ok) {
      const row = await db.cmsUser.findUnique({ where: { id: result.id } });
      if (row) await sendInvite(actor, row.email, row.role, locale);
    }
    return result;
  }

  // Serializable: dua Owner yang saling menonaktifkan bersamaan tidak bisa sama-sama lolos
  // guard "minimal satu Owner aktif" (salah satu transaksi gagal dan harus diulang).
  return mutate(actor, "cms.users.manage", updateInput, raw, (input) =>
    db.$transaction(
      async (tx) => {
        const before = await tx.cmsUser.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        if (before.id === actor.id) {
          if (input.role !== before.role) throw new FieldError({ role: "selfRole" });
          if (!input.active) throw new FieldError({ active: "selfActive" });
        }
        const losesOwner =
          before.role === "OWNER" && before.active && (input.role !== "OWNER" || !input.active);
        if (losesOwner) {
          const others = await tx.cmsUser.count({
            where: { role: "OWNER", active: true, id: { not: id } },
          });
          if (others === 0) throw new FieldError({ role: "lastOwner" });
        }
        const row = await tx.cmsUser.update({ where: { id }, data: input });
        await writeAudit(tx, actor, {
          action:
            before.active && !row.active
              ? "deactivate"
              : !before.active && row.active
                ? "activate"
                : "update",
          entity: "CmsUser",
          entityId: id,
          before,
          after: row,
        });
        return id;
      },
      { isolationLevel: "Serializable" },
    ),
  );
}
