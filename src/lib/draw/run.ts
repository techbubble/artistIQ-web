import "server-only";
import { eq } from "drizzle-orm";
import { metric } from "@vercel/functions";
import { db, drawings, dnas, dnaVersions, artworks } from "@/db";
import { loadArtworkBytes, putPrivate } from "@/lib/storage";
import { forModel } from "@/lib/dna/analyze";
import { inArray } from "drizzle-orm";
import { gate } from "./gate";
import { renderInStyle, RenderError } from "./generate";
import { applyProvenance } from "./watermark";


export async function runDrawing(id: string, site: string) {
  const t0 = Date.now();
  const [d] = await db.select().from(drawings).where(eq(drawings.id, id));
  if (!d) return;
  try {
    const [[dna], [ver]] = await Promise.all([
      db.select().from(dnas).where(eq(dnas.id, d.dnaId)),
      db.select().from(dnaVersions).where(eq(dnaVersions.id, d.dnaVersionId)),
    ]);
    const verdict = await gate(ver.strand, d.prompt, d.aspectRatio);
    if (verdict.verdict === "refuse") {
      await db.update(drawings).set({ status: "refused", verdict }).where(eq(drawings.id, id));
      metric("draw.outcome", 1, { outcome: "refused" });
      return;
    }
    await db.update(drawings).set({ status: "generating", verdict }).where(eq(drawings.id, id));
    const exIds = ver.strand.learnedFrom.exemplars;
    const refs = exIds.length ? await db.select().from(artworks).where(inArray(artworks.id, exIds)) : [];
    const references = await Promise.all(refs.map(async (a) => forModel(await loadArtworkBytes(a), 768)));
    const interpretation = verdict.interpretation || d.prompt;
    // One render, released as is. renderInStyle already retries empty responses.
    await db.update(drawings).set({ status: "generating", attempts: 1 }).where(eq(drawings.id, id));
    let raw: Buffer;
    try {
      raw = await renderInStyle({ strand: ver.strand, interpretation, aspectRatio: d.aspectRatio, references });
    } catch (e) {
      if (!(e instanceof RenderError)) throw e;
      console.warn("runDrawing: no image", e.problems);
      await db.update(drawings).set({ status: "failed", error: "The image service did not return a picture. Please try again." }).where(eq(drawings.id, id));
      metric("draw.outcome", 1, { outcome: "no_image" });
      return;
    }
    const out = await applyProvenance(raw, {
      dnaName: dna.name, artist: dna.artistName, address: dna.address?.startsWith("dna1") ? dna.address : ver.strand.address, code: d.code, site, fingerprint: ver.fingerprint,
    });
    const pathname = `drawings/${d.userId}/${d.id}.png`;
    await putPrivate(pathname, out.full, "image/png");
    await db.update(drawings).set({
      status: "ready", pathname, width: out.width, height: out.height, hashArt: out.hashArt, hashFull: out.hashFull,
    }).where(eq(drawings.id, id));
    metric("draw.outcome", 1, { outcome: "ok" });
    metric("draw.latency_ms", Date.now() - t0);
  } catch (e) {
    console.error("runDrawing failed", e);
    metric("draw.outcome", 1, { outcome: "error" });
    await db.update(drawings).set({ status: "failed", error: "Something interrupted this drawing. Please try again." }).where(eq(drawings.id, id));
  }
}
