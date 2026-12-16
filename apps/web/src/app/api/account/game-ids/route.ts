import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { addSavedId } from "@/server/account/game-ids";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { currentSession } from "@/server/user-session";

/**
 * POST /api/account/game-ids — "Simpan ID ini" dari checkout (02 CHK-16, ACC-04).
 * Hanya pengguna masuk; hanya dari origin sendiri (cookie SameSite=Lax + cek Origin);
 * duplikat dikembalikan apa adanya, batas 20 per akun. Respons hanya kode, tanpa data akun.
 */
export const dynamic = "force-dynamic";

const body = z.object({
  game: z.string().trim().min(1).max(80),
  account: z
    .record(z.string().max(32), z.string().max(128))
    .refine((r) => Object.keys(r).length <= 8),
  nickname: z.string().trim().max(64).optional(),
});

const NO_STORE = { "cache-control": "no-store" };

function json(status: number, payload: Record<string, unknown>) {
  return NextResponse.json(payload, { status, headers: NO_STORE });
}

/** Origin (bila dikirim browser) harus sama dengan host yang dilayani, termasuk di balik proxy. */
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
  if (!sameOrigin(req)) return json(403, { status: "FORBIDDEN" });

  const session = await currentSession();
  if (!session) return json(401, { status: "UNAUTHORIZED" });

  const limit = rateLimit(`game-ids:${session.user.id}:${clientIp(req.headers)}`, 20, 60_000);
  if (!limit.ok) return json(429, { status: "RATE_LIMITED" });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, { status: "BAD_REQUEST" });

  const res = await addSavedId(session.user.id, {
    gameRef: parsed.data.game,
    label: "",
    values: parsed.data.account,
    nickname: parsed.data.nickname,
  });
  if (!res.ok) {
    return json(res.error === "limit" ? 409 : 400, { status: res.error.toUpperCase() });
  }
  return json(200, { status: res.value.created ? "CREATED" : "EXISTS", id: res.value.id });
}
