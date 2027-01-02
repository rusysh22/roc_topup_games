import { type NextRequest } from "next/server";
import { z } from "zod";

import { collectPageView } from "@/server/analytics/collect";
import { clientIp } from "@/server/client-ip";
import { rateLimit } from "@/server/rate-limit";

/** POST /api/collect — kunjungan halaman toko (D-077). Selalu 204: tidak ada yang bisa ditebak. */
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  path: z.string().max(300),
  referrer: z.string().max(500).default(""),
  utm: z.string().max(80).default(""),
});

const done = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && !origin.endsWith(`//${host}`)) return done();
  if (!rateLimit(`collect:${clientIp(req.headers)}`, 120, 60_000).ok) return done();
  if (Number(req.headers.get("content-length") ?? 0) > 2_000) return done();
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (parsed.success) collectPageView(req.headers, parsed.data);
  return done();
}
