import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, rateLimit } from "@/server/rate-limit";
import { ReviewError, submitOrderReview } from "@/server/reviews/service";
import { currentUser } from "@/server/user-session";

/**
 * POST /api/orders/[invoice]/review — kirim ulasan untuk order berstatus SUCCESS (REV-01/02).
 */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(300).default(""),
  token: z.string().trim().optional(),
});

const NO_STORE = { "cache-control": "no-store" };

export async function POST(req: NextRequest, ctx: { params: Promise<{ invoice: string }> }) {
  const ip = clientIp(req.headers);
  const limit = rateLimit(`review:${ip}`, 20, 3600_000);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, code: "RATE_LIMITED" },
      { status: 429, headers: { ...NO_STORE, "retry-after": String(limit.retryAfterSec) } },
    );
  }

  const { invoice } = await ctx.params;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, code: "BAD_REQUEST" },
      { status: 400, headers: NO_STORE },
    );
  }

  const viewer = await currentUser().catch(() => null);
  const token = parsed.data.token || req.nextUrl.searchParams.get("t") || undefined;

  try {
    const row = await submitOrderReview({
      invoice,
      userId: viewer?.id ?? null,
      token,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    });
    return NextResponse.json(
      {
        ok: true,
        review: {
          id: row.id,
          rating: row.rating,
          comment: row.comment,
          authorMask: row.authorMask,
          createdAt: row.createdAt.toISOString(),
        },
      },
      { status: 201, headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof ReviewError) {
      const httpStatus =
        err.code === "ORDER_NOT_FOUND"
          ? 404
          : err.code === "FORBIDDEN"
            ? 403
            : err.code === "ALREADY_REVIEWED"
              ? 409
              : 400;
      return NextResponse.json(
        { ok: false, code: err.code },
        { status: httpStatus, headers: NO_STORE },
      );
    }
    throw err;
  }
}
