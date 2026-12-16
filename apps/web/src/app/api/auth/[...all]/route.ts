import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/server/auth";

/** Endpoint HTTP Better Auth (`/api/auth/*`): callback Google, keluar, dan klien bila perlu. */
export const { GET, POST } = toNextJsHandler(auth);
