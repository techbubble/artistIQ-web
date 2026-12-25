import "server-only";
import { and, desc, eq, inArray, isNotNull, or, sql } from "drizzle-orm";
import { db, dnas, dnaVersions, artworks, drawings } from "@/db";
import { getDemoArtist } from "@/lib/demo";
import { sigilSvg } from "./identity";

export type DnaCard = {
  id: string; slug: string; name: string; artistName: string; address: string; sigil: string;
  visibility: string; status: string; mine: boolean; demo: boolean;
  palette: { hex: string; weight: number }[]; summary: string; images: string[];
};

/** DNAs a user can draw with (their own + every public one), with preview images. */
export async function drawableDnaCards(userId: string | null): Promise<DnaCard[]> {
  const rows = await db.select({
    dna: dnas,
    palette: sql<{ hex: string; weight: number }[]>`${dnaVersions.strand}->'genome'->'palette'`,
    summary: sql<string>`${dnaVersions.strand}->'phenotype'->>'summary'`,
    fingerprint: dnaVersions.fingerprint,
    exemplars: sql<string[]>`${dnaVersions.strand}->'learnedFrom'->'exemplars'`,
  }).from(dnas).innerJoin(dnaVersions, eq(dnaVersions.id, dnas.currentVersionId))
    .where(and(isNotNull(dnas.currentVersionId), userId ? or(eq(dnas.visibility, "public"), eq(dnas.ownerId, userId)) : eq(dnas.visibility, "public")))
    .orderBy(desc(dnas.updatedAt)).limit(500);
  return withImages(rows, userId);
}

type Row = { dna: typeof dnas.$inferSelect; fingerprint: string; palette: DnaCard["palette"] | null; summary: string | null; exemplars: string[] | null };

async function withImages(rows: Row[], userId: string | null): Promise<DnaCard[]> {
  const mineUploads = rows.filter((r) => r.dna.ownerId === userId && !r.dna.demoArtist);
  const others = rows.filter((r) => r.dna.ownerId !== userId && !r.dna.demoArtist);
  const exIds = mineUploads.flatMap((r) => r.exemplars ?? []);
  const [exRows, drawRows] = await Promise.all([
    exIds.length ? db.select({ id: artworks.id, dnaId: artworks.dnaId }).from(artworks).where(inArray(artworks.id, exIds)) : Promise.resolve([]),
    others.length ? db.select({ id: drawings.id, dnaId: drawings.dnaId }).from(drawings)
      .where(and(inArray(drawings.dnaId, others.map((r) => r.dna.id)), eq(drawings.status, "ready"), eq(drawings.isPublic, true)))
      .orderBy(desc(drawings.createdAt)).limit(300) : Promise.resolve([]),
  ]);
  return rows.map(({ dna, fingerprint, palette, summary }) => {
    let images: string[] = [];
    if (dna.demoArtist) images = getDemoArtist(dna.demoArtist)?.works.slice(0, 3).map((w) => w.file) ?? [];
    else if (dna.ownerId === userId) images = exRows.filter((e) => e.dnaId === dna.id).slice(0, 3).map((e) => `/api/media/artwork/${e.id}?w=360`);
    else images = drawRows.filter((d) => d.dnaId === dna.id).slice(0, 3).map((d) => `/api/media/drawing/${d.id}?w=360`);
    return {
      id: dna.id, slug: dna.slug, name: dna.name, artistName: dna.artistName, address: dna.address ?? "", sigil: sigilSvg(fingerprint, 40),
      visibility: dna.visibility, status: dna.status, mine: dna.ownerId === userId, demo: !!dna.demoArtist && dna.ownerId !== userId,
      palette: palette ?? [], summary: summary ?? "", images,
    };
  });
}
