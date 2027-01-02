import type { NextRequest } from "next/server";

import { getPublicOrderByInvoiceAndToken } from "@/server/orders/queries";
import { reportRequest } from "@/server/security/events";

export const dynamic = "force-dynamic";

const TERMINAL = new Set(["SUCCESS", "FAILED", "REFUNDED", "EXPIRED", "CANCELLED"]);
const POLL_MS = 1_500;
const MAX_DURATION_MS = 55_000;

export async function GET(req: NextRequest, ctx: { params: Promise<{ invoice: string }> }) {
  const { invoice } = await ctx.params;
  const token = req.nextUrl.searchParams.get("t") ?? "";
  const initial = await getPublicOrderByInvoiceAndToken(invoice, token);
  if (!initial) {
    reportRequest("ORDER_TOKEN_INVALID", req.headers, "order", "", "GET");
    return new Response("Not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let lastSignature = `${initial.status}:${initial.payment?.status ?? ""}`;
      const send = (payload: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      send(initial);
      if (TERMINAL.has(initial.status)) {
        closed = true;
        controller.close();
        return;
      }

      const deadline = Date.now() + MAX_DURATION_MS;
      const tick = async () => {
        if (closed || req.signal.aborted || Date.now() >= deadline) {
          if (!closed) {
            closed = true;
            controller.close();
          }
          return;
        }
        try {
          const next = await getPublicOrderByInvoiceAndToken(invoice, token);
          if (!next) {
            closed = true;
            controller.close();
            return;
          }
          const sig = `${next.status}:${next.payment?.status ?? ""}`;
          if (sig !== lastSignature) {
            lastSignature = sig;
            send(next);
          }
          if (TERMINAL.has(next.status)) {
            closed = true;
            controller.close();
            return;
          }
        } catch {
          // Abaikan error sementara; polling berikutnya tetap berjalan.
        }
        if (!closed) {
          timer = setTimeout(tick, POLL_MS);
        }
      };

      timer = setTimeout(tick, POLL_MS);
    },
    cancel() {
      closed = true;
      if (timer) clearTimeout(timer);
    },
  });

  req.signal.addEventListener("abort", () => {
    closed = true;
    if (timer) clearTimeout(timer);
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
