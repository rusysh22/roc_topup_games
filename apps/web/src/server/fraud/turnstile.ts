import "server-only";

/**
 * Verifikasi Cloudflare Turnstile (02 CHK-20, 05 §1).
 * Jika `TURNSTILE_SECRET` belum diisi di env (dev/sandbox sebelum OI-09),
 * mengembalikan `configured: false` agar alur dev & E2E berjalan normal.
 */
export type TurnstileResult =
  { ok: true; configured: boolean } | { ok: false; code: "CAPTCHA_REQUIRED" | "CAPTCHA_FAILED" };

export async function verifyTurnstile(
  token: string | undefined,
  ip: string,
  fetchFn: typeof fetch = fetch,
): Promise<TurnstileResult> {
  const secret = process.env.TURNSTILE_SECRET?.trim();
  if (!secret) return { ok: true, configured: false };
  const clean = token?.trim();
  if (!clean) return { ok: false, code: "CAPTCHA_REQUIRED" };

  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", clean);
    if (ip && ip !== "unknown") form.set("remoteip", ip);

    const res = await fetchFn("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) return { ok: false, code: "CAPTCHA_FAILED" };
    const data = (await res.json()) as { success?: boolean };
    return data.success ? { ok: true, configured: true } : { ok: false, code: "CAPTCHA_FAILED" };
  } catch {
    return { ok: false, code: "CAPTCHA_FAILED" };
  }
}
