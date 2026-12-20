import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import { db } from "../db";
import { assertCan } from "../policy";

export type StoreContentConfig = {
  homeSeo: { id: string; en: string };
  footer: { noteId: string; noteEn: string };
  contactCs: { whatsapp: string; email: string; hoursId: string; hoursEn: string };
};

const CONTENT_KEYS = ["content.homeSeo", "content.footer", "content.contactCs"] as const;

export async function getPublicPage(slug: string, now = new Date()) {
  const row = await db.cmsPage.findFirst({
    where: {
      slug,
      status: "ACTIVE",
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      ],
    },
  });
  return row;
}

export async function listPublicFaqs() {
  return db.faq.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export async function listActiveAnnouncements(now = new Date()) {
  return db.announcement.findMany({
    where: {
      active: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    take: 3,
  });
}

function strObj(val: unknown): Record<string, string> {
  if (typeof val !== "object" || val === null || Array.isArray(val)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(val)) if (typeof v === "string") out[k] = v;
  return out;
}

export async function getStoreContentConfig(): Promise<StoreContentConfig> {
  const rows = await db.setting.findMany({ where: { key: { in: [...CONTENT_KEYS] } } });
  const map = new Map(rows.map((r) => [r.key, strObj(r.value)]));
  const seo = map.get("content.homeSeo") ?? {};
  const ftr = map.get("content.footer") ?? {};
  const cs = map.get("content.contactCs") ?? {};

  return {
    homeSeo: { id: seo.id ?? "", en: seo.en ?? "" },
    footer: { noteId: ftr.noteId ?? "", noteEn: ftr.noteEn ?? "" },
    contactCs: {
      whatsapp: cs.whatsapp ?? "",
      email: cs.email ?? "",
      hoursId: cs.hoursId ?? "",
      hoursEn: cs.hoursEn ?? "",
    },
  };
}

export async function updateStoreContentConfig(
  actor: Actor,
  input: StoreContentConfig,
): Promise<void> {
  assertCan(actor.role, "content.manage");
  const updates: [string, Prisma.InputJsonValue][] = [
    ["content.homeSeo", input.homeSeo],
    ["content.footer", input.footer],
    ["content.contactCs", input.contactCs],
  ];

  await db.$transaction(async (tx) => {
    for (const [key, value] of updates) {
      const before = await tx.setting.findUnique({ where: { key } });
      await tx.setting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      });
      await writeAudit(tx, actor, {
        action: "update",
        entity: "Setting",
        entityId: key,
        before: before?.value ?? null,
        after: value,
      });
    }
  });
}
