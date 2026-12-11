import { getObject } from "@/server/storage";

/** Sajikan media dari storage. Kunci berisi nama acak → aman di-cache lama (immutable). */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const { key } = await ctx.params;
  const object = await getObject(key.join("/"));
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(object.body), {
    headers: {
      "content-type": object.type,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
