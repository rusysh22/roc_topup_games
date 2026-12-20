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
import { db } from "../db";
import { verifyOrderToken } from "../orders/tokens";
import { assertCan } from "../policy";

import { z } from "zod";

import { maskReviewerName } from "@/lib/reviews";

export { maskReviewerName };

export class ReviewError extends Error {
  constructor(
    readonly code:
      | "ORDER_NOT_FOUND"
      | "FORBIDDEN"
      | "NOT_COMPLETED"
      | "ALREADY_REVIEWED"
      | "INVALID_RATING"
      | "COMMENT_TOO_LONG",
  ) {
    super(code);
  }
}

export async function submitOrderReview(input: {
  invoice: string;
  userId?: string | null;
  token?: string | null;
  rating: number;
  comment: string;
}) {
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new ReviewError("INVALID_RATING");
  }
  const comment = input.comment.trim();
  if (comment.length > 300) {
    throw new ReviewError("COMMENT_TOO_LONG");
  }

  const order = await db.order.findUnique({
    where: { invoice: input.invoice },
    include: {
      user: { select: { name: true } },
      lines: { take: 1, select: { gameId: true } },
      review: { select: { id: true } },
    },
  });
  if (!order) throw new ReviewError("ORDER_NOT_FOUND");

  const tokenOk = input.token ? verifyOrderToken(input.token, order.publicTokenHash) : false;
  const userOk = Boolean(input.userId && order.userId === input.userId);
  if (!tokenOk && !userOk) {
    throw new ReviewError("FORBIDDEN");
  }
  if (order.status !== "SUCCESS") {
    throw new ReviewError("NOT_COMPLETED");
  }
  if (order.review) {
    throw new ReviewError("ALREADY_REVIEWED");
  }

  const gameId = order.lines[0]?.gameId;
  if (!gameId) throw new ReviewError("ORDER_NOT_FOUND");

  const authorMask = maskReviewerName(order.user?.name ?? "", order.phone);

  try {
    return await db.review.create({
      data: {
        orderId: order.id,
        gameId,
        userId: order.userId,
        authorMask,
        rating: input.rating,
        comment,
      },
    });
  } catch (err) {
    if (typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002") {
      throw new ReviewError("ALREADY_REVIEWED");
    }
    throw err;
  }
}

export async function getGameReviewsAndRating(gameId: string, limit = 20) {
  const [agg, rows] = await Promise.all([
    db.review.aggregate({
      where: { gameId, hidden: false },
      _count: { _all: true },
      _avg: { rating: true },
    }),
    db.review.findMany({
      where: { gameId, hidden: false },
      orderBy: [{ createdAt: "desc" }],
      take: limit,
      select: {
        id: true,
        authorMask: true,
        rating: true,
        comment: true,
        reply: true,
        repliedAt: true,
        createdAt: true,
      },
    }),
  ]);

  const count = agg._count._all;
  const averageX10 = count > 0 && agg._avg.rating !== null ? Math.round(agg._avg.rating * 10) : 0;

  return {
    rating: { count, averageX10 },
    reviews: rows,
  };
}

// ---------------------------------------------------------------- CMS moderasi ulasan

export const reviewModerationInput = z.object({
  hidden: z.preprocess((v) => v === true || v === "on" || v === "true" || v === "1", z.boolean()),
  reply: z.preprocess((v) => v ?? "", z.string().trim().max(500, "tooLong")),
});

export async function listCmsReviews(actor: Actor, query: ListQuery = {}) {
  assertCan(actor.role, "content.manage");
  const { skip, take, page } = paging(query);
  const q = searchTerm(query.q);
  const hiddenFilter = query.filters?.hidden;
  const where: Prisma.ReviewWhereInput = {
    ...(q && {
      OR: [
        { authorMask: { contains: q, mode: "insensitive" } },
        { comment: { contains: q, mode: "insensitive" } },
        { order: { invoice: { contains: q, mode: "insensitive" } } },
        { game: { nameId: { contains: q, mode: "insensitive" } } },
      ],
    }),
    ...(hiddenFilter === "yes" && { hidden: true }),
    ...(hiddenFilter === "no" && { hidden: false }),
  };

  const [rows, total] = await Promise.all([
    db.review.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take,
      include: {
        game: { select: { nameId: true } },
        order: { select: { invoice: true } },
      },
    }),
    db.review.count({ where }),
  ]);

  return listResult(rows, total, page);
}

export async function getCmsReview(actor: Actor, id: string) {
  assertCan(actor.role, "content.manage");
  return db.review.findUnique({
    where: { id },
    include: {
      game: { select: { nameId: true } },
      order: { select: { invoice: true } },
    },
  });
}

export function saveReviewModeration(actor: Actor, id: string, raw: unknown, now = new Date()) {
  return mutate(actor, "content.manage", reviewModerationInput, raw, (input) =>
    db.$transaction(async (tx) => {
      const before = await tx.review.findUnique({ where: { id } });
      if (!before) throw new NotFoundError();
      const row = await tx.review.update({
        where: { id },
        data: {
          hidden: input.hidden,
          reply: input.reply,
          ...(input.reply &&
            input.reply !== before.reply && {
              repliedById: actor.id,
              repliedAt: now,
            }),
        },
      });
      await writeAudit(tx, actor, {
        action: "update",
        entity: "Review",
        entityId: id,
        before,
        after: row,
      });
      return id;
    }),
  );
}
