import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/server/auth";
import { reportRequest } from "@/server/security/events";

/** Endpoint HTTP Better Auth (`/api/auth/*`): callback Google, keluar, dan klien bila perlu. */
const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

/** Percobaan masuk langsung ke endpoint (melewati formulir) ikut tercatat (D-077). */
export async function POST(req: Request) {
  const res = await handlers.POST(req);
  const path = new URL(req.url).pathname.replace(/^\/api\/auth/, "auth");
  if (res.status === 429) reportRequest("RATE_LIMITED", req.headers, path);
  else if (res.status >= 400 && res.status < 500 && /sign-in|two-factor/.test(path)) {
    reportRequest(
      path.includes("two-factor") ? "TWO_FACTOR_FAILED" : "LOGIN_FAILED",
      req.headers,
      path,
    );
  }
  return res;
}
