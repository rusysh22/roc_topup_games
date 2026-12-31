import "server-only";

import { sandboxFakeGateway } from "./sandbox-fake";
import type { PaymentGateway } from "./types";

import { sandboxMode } from "../sandbox";

const ADAPTERS: Record<string, PaymentGateway> = {
  SANDBOX_FAKE: sandboxFakeGateway,
};

export function getPaymentGateway(code: string): PaymentGateway | null {
  const adapter = ADAPTERS[code];
  if (!adapter) return null;
  if (adapter.sandbox && process.env.NODE_ENV === "production" && !sandboxMode()) return null;
  return adapter;
}
