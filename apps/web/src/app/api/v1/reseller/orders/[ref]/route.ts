import { db } from "@/server/db";
import { apiOrderView } from "@/server/reseller/api";
import { apiError, apiJson, withApiCaller } from "@/server/reseller/api-http";

/** GET /api/v1/reseller/orders/{ref_id atau invoice} — status order milik reseller ini. */
export async function GET(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const auth = await withApiCaller(req);
  if ("response" in auth) return auth.response;
  const ref = decodeURIComponent((await params).ref)
    .trim()
    .slice(0, 64);
  const order = await db.order.findFirst({
    where: {
      userId: auth.caller.userId,
      OR: [{ externalRef: ref }, { invoice: ref }],
    },
    select: { id: true },
  });
  if (!order) return apiError(404, "ORDER_NOT_FOUND");
  return apiJson({ success: true, data: await apiOrderView({ id: order.id }) });
}
