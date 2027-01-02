import { NextResponse, type NextRequest } from "next/server";

import { getPublicOrderByInvoiceAndToken } from "@/server/orders/queries";
import { reportRequest } from "@/server/security/events";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

export async function GET(req: NextRequest, ctx: { params: Promise<{ invoice: string }> }) {
  const { invoice } = await ctx.params;
  const token = req.nextUrl.searchParams.get("t") ?? "";
  const order = await getPublicOrderByInvoiceAndToken(invoice, token);
  if (!order) {
    reportRequest("ORDER_TOKEN_INVALID", req.headers, "order", "", "GET");
    return NextResponse.json({ status: "NOT_FOUND" }, { status: 404, headers: NO_STORE });
  }
  return NextResponse.json(order, { status: 200, headers: NO_STORE });
}
