import sharp from "sharp";
import { eq } from "drizzle-orm";
import { db, drawings, dnas } from "@/db";
import { getUser } from "@/lib/auth/session";
import { readPrivateBlob } from "@/lib/storage";

export async function GET(req: Request, ctx: RouteContext<"/api/media/drawing/[id]">) {
  const { id } = await ctx.params;
  const [row] = await db.select({ d: drawings, ownerId: dnas.ownerId, name: dnas.slug }).from(drawings).innerJoin(dnas, eq(drawings.dnaId, dnas.id)).where(eq(drawings.id, id));
  if (!row?.d.pathname) return new Response("Not found", { status: 404 });
  if (!row.d.isPublic) {
    const user = await getUser();
    if (!user || (user.id !== row.d.userId && user.id !== row.ownerId)) return new Response("Not found", { status: 404 });
  }
  const buf = await readPrivateBlob(row.d.pathname);
  const sp = new URL(req.url).searchParams;
  const w = Number(sp.get("w"));
  if (w) {
    const out = await sharp(buf).resize(Math.min(1200, Math.max(64, w))).webp({ quality: 82 }).toBuffer();
    return new Response(new Uint8Array(out), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400, immutable" } });
  }
  const headers: Record<string, string> = { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400, immutable" };
  if (sp.get("download")) headers["Content-Disposition"] = `attachment; filename="${row.name}-${row.d.code}.png"`;
  return new Response(new Uint8Array(buf), { headers });
}
