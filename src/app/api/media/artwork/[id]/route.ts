import sharp from "sharp";
import { and, eq } from "drizzle-orm";
import { db, artworks } from "@/db";
import { getUser } from "@/lib/auth/session";
import { loadArtworkBytes } from "@/lib/storage";

/** Source artworks are private to their owner. Never served publicly. */
export async function GET(req: Request, ctx: RouteContext<"/api/media/artwork/[id]">) {
  const { id } = await ctx.params;
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const [a] = await db.select().from(artworks).where(and(eq(artworks.id, id), eq(artworks.ownerId, user.id)));
  if (!a || !a.path) return new Response("Not found", { status: 404 });
  const w = Math.min(1600, Math.max(64, Number(new URL(req.url).searchParams.get("w")) || 480));
  const out = await sharp(await loadArtworkBytes(a)).rotate().resize(w, w, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  return new Response(new Uint8Array(out), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=3600" } });
}
