import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { RESELLER_ENABLED } from "@/lib/features";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { applyForReseller } from "@/server/reseller/service";
import { currentSession } from "@/server/user-session";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  methodCode: z.string().trim().min(1).max(40).optional(),
  note: z.string().trim().max(400).optional(),
});

const NO_STORE = { "cache-control": "no-store" };

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  // Fitur reseller belum aktif (D-045): upgrade ditolak seperti endpoint yang tidak ada.
  if (!RESELLER_ENABLED) return NextResponse.json({ status: "NOT_FOUND" }, { status: 404 });
  if (!sameOrigin(req)) {
    return NextResponse.json({ status: "FORBIDDEN" }, { status: 403, headers: NO_STORE });
  }
  const session = await currentSession();
  if (!session) {
    return NextResponse.json({ status: "UNAUTHORIZED" }, { status: 401, headers: NO_STORE });
  }

  const limit = rateLimit(`reseller-apply:${session.user.id}:${clientIp(req.headers)}`, 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json({ status: "RATE_LIMITED" }, { status: 429, headers: NO_STORE });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ status: "BAD_REQUEST" }, { status: 400, headers: NO_STORE });
  }

  const res = await applyForReseller({
    userId: session.user.id,
    methodCode: parsed.data.methodCode,
    note: parsed.data.note,
  });
  if (!res.ok) {
    return NextResponse.json({ status: res.code }, { status: res.httpStatus, headers: NO_STORE });
  }
  return NextResponse.json(res, { status: 201, headers: NO_STORE });
}
