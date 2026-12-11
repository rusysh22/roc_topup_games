import { NextResponse } from "next/server";

/**
 * GET /api/health — liveness check untuk CI, load balancer, dan smoke test.
 * HANYA mengembalikan status proses. Tidak ada versi, env, atau nama host
 * (05_ARCHITECTURE §5: jangan bocorkan rahasia/infra).
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ status: "ok" }, { headers: { "cache-control": "no-store" } });
}
