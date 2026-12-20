import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { writeAudit, type Actor } from "../audit";
import {
  listResult,
  mutate,
  NotFoundError,
  paging,
  searchTerm,
  type ListQuery,
} from "../catalog/common";
import { articleInput } from "../catalog/schemas";
import { db } from "../db";
import { assertCan } from "../policy";
import { mediaUrl } from "../storage";

/**
 * Artikel / berita & event game (feedback beranda klien, Batch 12B).
 * CMS: modul Promosi (izin `promos.manage`). Toko: 4 terbaru di beranda + `/articles`.
 */

// ------------------------------------------------------------------ CMS

export async function listCmsArticles(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "promos.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const status = query.filters?.status;
  const where: Prisma.ArticleWhereInput = {
    ...(q && {
      OR: [
        { titleId: { contains: q, mode: "insensitive" } },
        { titleEn: { contains: q, mode: "insensitive" } },
        { tag: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(status &&
      ["DRAFT", "ACTIVE", "ARCHIVED"].includes(status) && { status: status as "ACTIVE" }),
  };
  const [rows, total] = await Promise.all([
    db.article.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }],
      skip,
      take,
      include: { game: { select: { nameId: true } } },
    }),
    db.article.count({ where }),
  ]);
  return listResult(rows, total, page);
}

export async function getCmsArticle(actor: Actor, id: string) {
  assertCan(actor.role, "promos.manage");
  return db.article.findUnique({ where: { id } });
}

export function saveArticle(
  actor: Actor,
  id: string | null,
  raw: unknown,
  media: { imageKey?: string } = {},
) {
  return mutate(
    actor,
    "promos.manage",
    articleInput,
    raw,
    (input) =>
      db.$transaction(async (tx) => {
        const data = { ...input, ...(media.imageKey && { imageKey: media.imageKey }) };
        if (!id) {
          const row = await tx.article.create({ data });
          await writeAudit(tx, actor, {
            action: "create",
            entity: "Article",
            entityId: row.id,
            after: row,
          });
          return row.id;
        }
        const before = await tx.article.findUnique({ where: { id } });
        if (!before) throw new NotFoundError();
        const row = await tx.article.update({ where: { id }, data });
        await writeAudit(tx, actor, {
          action: "update",
          entity: "Article",
          entityId: id,
          before,
          after: row,
        });
        return id;
      }),
    "slug",
  );
}

// ------------------------------------------------------------------ Toko

export type ArticleCard = {
  slug: string;
  tag: string;
  title: { id: string; en: string };
  excerpt: { id: string; en: string };
  imageUrl?: string;
  gameSlug?: string;
  gameName?: { id: string; en: string };
  publishedAt: Date;
};

const PUBLIC_SELECT = {
  slug: true,
  tag: true,
  titleId: true,
  titleEn: true,
  excerptId: true,
  excerptEn: true,
  imageKey: true,
  publishedAt: true,
  game: { select: { slug: true, nameId: true, nameEn: true, status: true } },
} satisfies Prisma.ArticleSelect;

type PublicRow = Prisma.ArticleGetPayload<{ select: typeof PUBLIC_SELECT }>;

function toCard(a: PublicRow): ArticleCard {
  const liveGame = a.game && a.game.status === "ACTIVE" ? a.game : null;
  return {
    slug: a.slug,
    tag: a.tag,
    title: { id: a.titleId, en: a.titleEn || a.titleId },
    excerpt: { id: a.excerptId, en: a.excerptEn || a.excerptId },
    imageUrl: mediaUrl(a.imageKey),
    gameSlug: liveGame?.slug,
    gameName: liveGame
      ? { id: liveGame.nameId, en: liveGame.nameEn || liveGame.nameId }
      : undefined,
    publishedAt: a.publishedAt,
  };
}

function publicWhere(now: Date): Prisma.ArticleWhereInput {
  return { status: "ACTIVE", publishedAt: { lte: now } };
}

export const ARTICLES_PER_PAGE = 12;

export async function listPublicArticles(page = 1, now = new Date()) {
  const p = Math.max(1, Math.floor(page));
  const where = publicWhere(now);
  const [rows, total] = await Promise.all([
    db.article.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }],
      skip: (p - 1) * ARTICLES_PER_PAGE,
      take: ARTICLES_PER_PAGE,
      select: PUBLIC_SELECT,
    }),
    db.article.count({ where }),
  ]);
  return {
    items: rows.map(toCard),
    page: p,
    pages: Math.max(1, Math.ceil(total / ARTICLES_PER_PAGE)),
  };
}

export async function latestArticles(take = 4, now = new Date()): Promise<ArticleCard[]> {
  const rows = await db.article.findMany({
    where: publicWhere(now),
    orderBy: [{ publishedAt: "desc" }],
    take,
    select: PUBLIC_SELECT,
  });
  return rows.map(toCard);
}

export async function getPublicArticle(slug: string, now = new Date()) {
  const row = await db.article.findFirst({
    where: { slug, ...publicWhere(now) },
    select: { ...PUBLIC_SELECT, bodyId: true, bodyEn: true, updatedAt: true },
  });
  if (!row) return null;
  return {
    ...toCard(row),
    body: { id: row.bodyId, en: row.bodyEn || row.bodyId },
    updatedAt: row.updatedAt,
  };
}
