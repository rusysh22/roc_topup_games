/**
 * Tujuan `?next=` setelah masuk. Hanya path internal berawalan `/` (bukan `//host`,
 * bukan `\`, bukan skema) agar tidak bisa dipakai untuk open redirect.
 */
export function safeNext(value: string | null | undefined, fallback: string): string {
  if (!value || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\s]/.test(value)) return fallback;
  return value;
}

/** Header permintaan berisi path + query asli; diisi `proxy.ts`, dibaca server component. */
export const PATH_HEADER = "x-rd-path";

/** Path yang diminta (dari `proxy.ts`) bila berada di bawah `scope`; selain itu `fallback`. */
export function requestedPathWithin(raw: string | null, scope: string, fallback: string): string {
  const path = safeNext(raw, "");
  if (path === scope || path.startsWith(`${scope}/`) || path.startsWith(`${scope}?`)) return path;
  return fallback;
}
