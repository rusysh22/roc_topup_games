import "server-only";

export type WhatsappSendResult =
  | { ok: true; status: "SENT"; providerRef: string }
  | { ok: false; status: "NOT_CONFIGURED" | "FAILED"; error: string };

/**
 * Adapter WhatsApp (05 §6 `WA_PROVIDER_*`, OI-03).
 * Bila `WA_PROVIDER_URL` belum dikonfigurasi, mengembalikan `NOT_CONFIGURED` secara jujur
 * tanpa pernah mensimulasikan sukses palsu (04 DON'T).
 */
export async function sendWhatsappMessage(input: {
  to: string;
  text: string;
}): Promise<WhatsappSendResult> {
  const endpoint = process.env.WA_PROVIDER_URL?.trim();
  if (!endpoint) {
    return {
      ok: false,
      status: "NOT_CONFIGURED",
      error: "WA_PROVIDER_NOT_CONFIGURED",
    };
  }

  const token = process.env.WA_PROVIDER_TOKEN?.trim() ?? "";
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify({ to: input.to, text: input.text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return { ok: false, status: "FAILED", error: `WA_HTTP_${res.status}` };
    }
    const data = (await res.json().catch(() => null)) as { id?: string } | null;
    return { ok: true, status: "SENT", providerRef: data?.id ?? "" };
  } catch (err) {
    return {
      ok: false,
      status: "FAILED",
      error: err instanceof Error ? err.message.slice(0, 180) : "WA_NETWORK_ERROR",
    };
  }
}
