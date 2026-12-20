import "server-only";

import { NextResponse } from "next/server";

import { clientIp } from "../rate-limit";

import { authenticateApi, type ApiCaller } from "./api";

const NO_STORE = { "cache-control": "no-store" };

export function apiJson(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export function apiError(status: number, code: string, extra: Record<string, unknown> = {}) {
  return apiJson({ success: false, error: { code, ...extra } }, status);
}

/** Autentikasi kunci API → caller, atau respons error JSON siap kirim. */
export async function withApiCaller(
  req: Request,
): Promise<{ caller: ApiCaller; ip: string } | { response: NextResponse }> {
  const ip = clientIp(req.headers);
  const auth = await authenticateApi(req.headers, ip);
  if (!auth.ok) {
    return {
      response: apiJson(
        { success: false, error: { code: auth.code } },
        auth.status,
        auth.retryAfter ? { "retry-after": String(auth.retryAfter) } : {},
      ),
    };
  }
  return { caller: auth.caller, ip };
}
