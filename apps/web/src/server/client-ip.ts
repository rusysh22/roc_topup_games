import "server-only";

/**
 * IP klien, satu aturan untuk seluruh aplikasi (rate limit, daftar hitam, audit, keamanan).
 *
 * `x-forwarded-for` bisa diisi sembarang oleh pengunjung kecuali reverse proxy menimpanya.
 * `TRUSTED_PROXY_HOPS=n` mengambil alamat ke-n dari kanan, yaitu yang ditulis proxy milik sendiri
 * (1 = hanya Nginx/Caddy, 2 = Cloudflare + Nginx). Tanpa env ini dipakai alamat paling kiri, yang
 * hanya benar bila proxy MENIMPA header tersebut (lihat runbook).
 */
export function clientIp(headers: Pick<Headers, "get">, fallback = "unknown"): string {
  const list = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  const hops = Math.trunc(Number(process.env.TRUSTED_PROXY_HOPS) || 0);
  const picked = hops > 0 ? list[Math.max(0, list.length - hops)] : list[0];
  const ip = picked || headers.get("x-real-ip")?.trim() || "";
  return ip.replace(/^::ffff:/i, "").slice(0, 64) || fallback;
}
