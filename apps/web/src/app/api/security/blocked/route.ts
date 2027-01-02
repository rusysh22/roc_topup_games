import { type NextRequest } from "next/server";

import { BLOCKED_URL_HEADER, scanRequest } from "@/lib/security/request-scan";
import { reportRequest } from "@/server/security/events";

/**
 * Tujuan rewrite `proxy.ts` untuk permintaan pemindai celah: dicatat, lalu dibalas 404 polos.
 * Jenisnya dihitung ulang dari alamat asli, jadi memanggil route ini langsung tidak bisa
 * memalsukan catatan atas nama alamat lain.
 */
export const dynamic = "force-dynamic";

function handle(req: NextRequest) {
  const raw = req.headers.get(BLOCKED_URL_HEADER) ?? "";
  const cut = raw.indexOf("?");
  const pathname = cut < 0 ? raw : raw.slice(0, cut);
  const search = cut < 0 ? "" : raw.slice(cut);
  const hit = raw ? scanRequest(pathname, search) : null;
  if (hit) {
    // Isi query hanya disimpan untuk injeksi (bahan penyelidikan), dipotong 200 karakter.
    reportRequest(hit, req.headers, pathname, hit === "INJECTION" ? search : "", req.method);
  }
  return new Response("Not Found", {
    status: 404,
    headers: { "cache-control": "no-store", "content-type": "text/plain" },
  });
}

export {
  handle as GET,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
  handle as OPTIONS,
};
