import "server-only";
import { and, eq } from "drizzle-orm";
import { db, users, dnas, artworks, dnaVersions } from "@/db";
import { buildDna } from "@/lib/dna/build";
import { pendingAddress } from "@/lib/dna/identity";
import { mapLimit, randomHex, slugify } from "@/lib/util";
import { DEMO_ARTISTS } from "./index";

export const DEMO_OWNER_EMAIL = "demo@artistiq.system";

/** Ensure every demo artist has a ready, public DNA owned by the system demo account. Idempotent. */
export async function seedDemoDnas(log: (s: string) => void = console.log) {
  const [owner] = await db.insert(users).values({ email: DEMO_OWNER_EMAIL, displayName: "artistIQ demo" })
    .onConflictDoUpdate({ target: users.email, set: { displayName: "artistIQ demo" } }).returning();

  await mapLimit(DEMO_ARTISTS, 3, async (a) => {
    let [dna] = await db.select().from(dnas).where(and(eq(dnas.ownerId, owner.id), eq(dnas.demoArtist, a.slug)));
    if (dna?.status === "ready" && dna.currentVersionId) { log(`${a.name}: ready`); return; }
    if (!dna) {
      let slug = slugify(a.name);
      const [taken] = await db.select({ id: dnas.id }).from(dnas).where(eq(dnas.slug, slug));
      if (taken) slug = `${slug}-${randomHex(2)}`;
      [dna] = await db.insert(dnas).values({
        ownerId: owner.id, name: a.name, slug, address: pendingAddress(),
        artistName: a.name, demoArtist: a.slug, visibility: "public", status: "building",
      }).returning();
      await db.insert(artworks).values(a.works.map((w) => ({
        dnaId: dna.id, ownerId: owner.id, source: "demo" as const, path: w.file, title: `${w.title} (${w.year})`,
        contentType: "image/jpeg", width: w.width, height: w.height,
      })));
    }
    log(`${a.name}: learning...`);
    await buildDna(dna.id);
    const [after] = await db.select().from(dnas).where(eq(dnas.id, dna.id));
    log(`${a.name}: ${after.status}${after.statusDetail ? " (" + after.statusDetail + ")" : ""}`);
  });
  return owner.id;
}

/** The ready, public demo DNAs (learned once, shared by everyone). */
export async function getDemoDnas() {
  const ownerId = await getDemoOwnerId();
  if (!ownerId) return [];
  const rows = await db.select({ dna: dnas, fingerprint: dnaVersions.fingerprint }).from(dnas)
    .innerJoin(dnaVersions, eq(dnaVersions.id, dnas.currentVersionId))
    .where(and(eq(dnas.ownerId, ownerId), eq(dnas.visibility, "public")));
  return rows.filter((r) => r.dna.status === "ready").map((r) => ({ ...r.dna, fingerprint: r.fingerprint }));
}

export async function getDemoOwnerId() {
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, DEMO_OWNER_EMAIL));
  return u?.id ?? null;
}
