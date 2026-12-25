import { eq, or } from "drizzle-orm";
import { db, dnas, dnaVersions } from "@/db";
import { getUser } from "@/lib/auth/session";

/** Download the DNA strand (current version) as JSON. Owner, or anyone if public. Accepts id or slug. */
export async function GET(_req: Request, ctx: RouteContext<"/api/dna/[id]/strand">) {
  const { id } = await ctx.params;
  const isUuid = /^[0-9a-f-]{36}$/.test(id);
  const [dna] = await db.select().from(dnas).where(isUuid ? or(eq(dnas.id, id), eq(dnas.slug, id)) : eq(dnas.slug, id));
  if (!dna?.currentVersionId) return new Response("Not found", { status: 404 });
  if (dna.visibility !== "public") {
    const user = await getUser();
    if (user?.id !== dna.ownerId) return new Response("Not found", { status: 404 });
  }
  const [v] = await db.select().from(dnaVersions).where(eq(dnaVersions.id, dna.currentVersionId));
  return new Response(JSON.stringify({ fingerprint: v.fingerprint, strand: v.strand }, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `inline; filename="${dna.slug}.dna.json"` },
  });
}
