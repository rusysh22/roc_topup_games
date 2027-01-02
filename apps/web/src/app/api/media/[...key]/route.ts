import { isPrivateMedia, verifyMediaSignature } from "@/lib/media-token";
import { getObject } from "@/server/storage";

/**
 * Sajikan media dari storage. Media toko (sampul, banner, ikon) berkunci acak → aman di-cache
 * lama. Bukti kirim & refund wajib membawa tanda tangan yang masih berlaku dan tidak di-cache;
 * tanpa itu jawabannya sama dengan berkas yang tidak ada.
 */
export async function GET(req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const key = (await ctx.params).key.join("/");
  const secret = isPrivateMedia(key);
  if (secret) {
    const query = new URL(req.url).searchParams;
    if (!verifyMediaSignature(key, query.get("e"), query.get("s"))) return notFound();
  }
  const object = await getObject(key);
  if (!object) return notFound();
  return new Response(Buffer.from(object.body), {
    headers: {
      "content-type": object.type,
      "cache-control": secret ? "private, no-store" : "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      ...(secret && { "referrer-policy": "no-referrer", "x-robots-tag": "noindex" }),
    },
  });
}

function notFound() {
  return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
}
