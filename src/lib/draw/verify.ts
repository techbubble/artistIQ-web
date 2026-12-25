import "server-only";
import { eq, sql, type AnyColumn } from "drizzle-orm";
import { db, drawings, dnas } from "@/db";
import { addressTag } from "@/lib/dna/identity";
import { extractPayload, dHash } from "./watermark";

export type VerifyResult =
  | { found: false; hash: string }
  | { found: true; method: "watermark" | "perceptual"; distance?: number; drawingId: string; code: string; prompt: string; createdAt: Date;
      dna: { name: string; slug: string; address: string; artistName: string; visibility: string }; tagMatches: boolean };

export async function verifyImage(buf: Buffer): Promise<VerifyResult> {
  const payload = await extractPayload(buf).catch(() => null);
  const hash = await dHash(buf);
  const select = { d: drawings, n: dnas };
  if (payload) {
    const [row] = await db.select(select).from(drawings).innerJoin(dnas, eq(drawings.dnaId, dnas.id)).where(eq(drawings.code, payload.code));
    if (row) return shape(row, "watermark", undefined, addressTag(row.n.address ?? "") === payload.tag);
  }
  const dist = (col: AnyColumn) => sql<number>`bit_count(('x' || ${col})::bit(64) # ('x' || ${hash})::bit(64))`;
  const [near] = await db.select({ ...select, dist: sql<number>`least(${dist(drawings.hashArt)}, ${dist(drawings.hashFull)})`.as("dist") })
    .from(drawings).innerJoin(dnas, eq(drawings.dnaId, dnas.id))
    .where(sql`${drawings.hashArt} is not null`)
    .orderBy(sql`dist`).limit(1);
  if (near && Number(near.dist) <= 10) return shape(near, "perceptual", Number(near.dist), true);
  return { found: false, hash };
}

function shape(row: { d: typeof drawings.$inferSelect; n: typeof dnas.$inferSelect }, method: "watermark" | "perceptual", distance: number | undefined, tagMatches: boolean): VerifyResult {
  return {
    found: true, method, distance, drawingId: row.d.id, code: row.d.code, prompt: row.d.prompt, createdAt: row.d.createdAt, tagMatches,
    dna: { name: row.n.name, slug: row.n.slug, address: row.n.address ?? "", artistName: row.n.artistName, visibility: row.n.visibility },
  };
}
