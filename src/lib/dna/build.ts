import "server-only";
import { and, asc, eq, max } from "drizzle-orm";
import { metric } from "@vercel/functions";
import { db, dnas, dnaVersions, artworks, type Dna } from "@/db";
import { deleteBlobs, loadArtworkBytes, putPrivate, readPrivateBlob } from "@/lib/storage";
import { mapLimit } from "@/lib/util";
import { extractFeatures, aggregateGenome, pickExemplars, describeGenome } from "./features";
import { analyzeArtwork, synthesizePhenotype, refinePhenotype, forModel } from "./analyze";
import { fingerprint, makeAddress, isMinted } from "./identity";
import { DNA_FORMAT, MIN_ARTWORKS, type Strand } from "./types";

async function setStatus(id: string, patch: Partial<Pick<Dna, "status" | "statusDetail" | "progress" | "currentVersionId">>) {
  await db.update(dnas).set({ ...patch, updatedAt: new Date() }).where(eq(dnas.id, id));
}

async function nextVersion(dnaId: string) {
  const [r] = await db.select({ v: max(dnaVersions.version) }).from(dnaVersions).where(eq(dnaVersions.dnaId, dnaId));
  return (r?.v ?? 0) + 1;
}

async function currentStrand(dna: Dna) {
  if (!dna.currentVersionId) return null;
  const [v] = await db.select().from(dnaVersions).where(eq(dnaVersions.id, dna.currentVersionId));
  return v ?? null;
}

/** Learn: measure + analyze every artwork, synthesize a strand, store as a new version. */
export async function buildDna(dnaId: string, notes?: string | null) {
  const t0 = Date.now();
  const [dna] = await db.select().from(dnas).where(eq(dnas.id, dnaId));
  if (!dna) return;
  try {
    const works = await db.select().from(artworks).where(eq(artworks.dnaId, dnaId)).orderBy(asc(artworks.createdAt));
    if (works.length < MIN_ARTWORKS) throw new Error(`Need at least ${MIN_ARTWORKS} artworks`);
    let done = 0;
    const total = works.length;
    await setStatus(dnaId, { status: "building", progress: 2, statusDetail: `Studying ${total} artworks` });

    const studied = await mapLimit(works, 5, async (w) => {
      // Originals deleted after an earlier learn: reuse what was measured and seen then.
      if (!w.path && w.features && w.analysis) {
        done++;
        return { id: w.id, features: w.features, analysis: w.analysis, buf: null as Buffer | null };
      }
      const buf: Buffer | null = await loadArtworkBytes(w);
      const features = w.features ?? (await extractFeatures(buf!));
      const analysis = w.analysis ?? (await analyzeArtwork(buf!));
      await db.update(artworks).set({ features, analysis, width: features.width, height: features.height }).where(eq(artworks.id, w.id));
      done++;
      await setStatus(dnaId, { progress: Math.round(5 + (done / total) * 70), statusDetail: `Studied ${done} of ${total} artworks` });
      return { id: w.id, features, analysis, buf };
    });

    await setStatus(dnaId, { progress: 80, statusDetail: "Synthesizing the strand" });
    const genome = aggregateGenome(studied.map((s) => s.features));
    const exemplarIds = pickExemplars(studied.filter((s) => s.buf), genome, 4);
    const exemplars = await Promise.all(studied.filter((s) => s.buf && exemplarIds.includes(s.id)).map((s) => forModel(s.buf!, 768)));
    const prev = await currentStrand(dna);
    const phenotype = await synthesizePhenotype({
      analyses: studied.map((s) => s.analysis), genomeText: describeGenome(genome),
      artist: dna.artistName, notes, exemplars,
    });

    const version = await nextVersion(dnaId);
    const strandBody: Omit<Strand, "createdAt"> = {
      format: DNA_FORMAT, name: dna.name, artist: dna.artistName, address: isMinted(dna.address) ? dna.address : "", version,
      parent: prev?.fingerprint ?? null,
      learnedFrom: { count: total, source: dna.demoArtist ? "demo" : "upload", exemplars: exemplarIds },
      genome, phenotype,
      // Artist directives survive a re-learn; they are re-applied on top of the fresh phenotype.
      directives: prev?.strand.directives ?? [],
    };
    let strand: Strand = { ...strandBody, createdAt: new Date().toISOString() };
    if (strand.directives.length) {
      await setStatus(dnaId, { progress: 92, statusDetail: "Re-applying your directives" });
      const r = await refinePhenotype(strand, strand.directives.map((d) => d.text).join("; "));
      strand = { ...strand, phenotype: r.phenotype };
    }
    const fp = fingerprint(strand);
    // The DNA's identity comes from what was learned: the first strand's fingerprint mints the address.
    const address = isMinted(dna.address) ? dna.address : makeAddress(fp);
    strand = { ...strand, address };
    const [row] = await db.insert(dnaVersions).values({ dnaId, version, strand, fingerprint: fp, kind: "learn", instruction: notes ?? null }).returning();
    if (!isMinted(dna.address)) await db.update(dnas).set({ address }).where(eq(dnas.id, dnaId));
    if (!dna.demoArtist) await pruneOriginals(dnaId, exemplarIds);
    await setStatus(dnaId, { status: "ready", progress: 100, statusDetail: null, currentVersionId: row.id });
    metric("dna.build", 1, { outcome: "ok" });
    metric("dna.build_ms", Date.now() - t0, { artworks: String(total > 20 ? "20+" : total) });
  } catch (e) {
    console.error("buildDna failed", e);
    metric("dna.build", 1, { outcome: "error" });
    await setStatus(dnaId, { status: "failed", statusDetail: e instanceof Error ? e.message.slice(0, 300) : "Build failed" });
  }
}

/**
 * Privacy: once a DNA is learned, uploaded originals are deleted. The exemplars used to guide drawings
 * are kept only as small (768px) reference copies; every other work keeps just its measurements and analysis.
 */
export async function pruneOriginals(dnaId: string, keep: string[]) {
  const works = await db.select().from(artworks).where(and(eq(artworks.dnaId, dnaId), eq(artworks.source, "upload")));
  for (const w of works) {
    if (!w.path) continue;
    try {
      if (keep.includes(w.id)) {
        if (w.path.startsWith("refs/")) continue;
        const small = await forModel(await readPrivateBlob(w.path), 768);
        const ref = `refs/${w.ownerId}/${dnaId}/${w.id}.jpg`;
        await putPrivate(ref, small, "image/jpeg");
        await db.update(artworks).set({ path: ref, contentType: "image/jpeg", bytes: small.length }).where(eq(artworks.id, w.id));
        await deleteBlobs([w.path]);
      } else {
        await db.update(artworks).set({ path: "" }).where(eq(artworks.id, w.id));
        await deleteBlobs([w.path]);
      }
    } catch (e) {
      console.error("pruneOriginals failed", w.id, e);
      metric("dna.prune", 1, { outcome: "error" });
    }
  }
}

/** Finesse: apply an artist instruction to the current strand, producing a new version. */
export async function refineDna(dnaId: string, instruction: string) {
  const [dna] = await db.select().from(dnas).where(eq(dnas.id, dnaId));
  if (!dna) return;
  const prev = await currentStrand(dna);
  if (!prev) return;
  try {
    const { phenotype, directive } = await refinePhenotype(prev.strand, instruction);
    const version = await nextVersion(dnaId);
    const strand: Strand = {
      ...prev.strand, version, parent: prev.fingerprint, phenotype,
      directives: [...prev.strand.directives, { text: directive, version, at: new Date().toISOString() }],
      createdAt: new Date().toISOString(),
    };
    const [row] = await db.insert(dnaVersions).values({ dnaId, version, strand, fingerprint: fingerprint(strand), kind: "refine", instruction }).returning();
    await setStatus(dnaId, { status: "ready", statusDetail: null, currentVersionId: row.id });
    metric("dna.refine", 1, { outcome: "ok" });
  } catch (e) {
    console.error("refineDna failed", e);
    metric("dna.refine", 1, { outcome: "error" });
    await setStatus(dnaId, { status: "ready", statusDetail: "Refinement failed: " + (e instanceof Error ? e.message.slice(0, 200) : "unknown") });
  }
}

export async function getOwnedDna(id: string, ownerId: string) {
  const [d] = await db.select().from(dnas).where(and(eq(dnas.id, id), eq(dnas.ownerId, ownerId)));
  return d ?? null;
}
