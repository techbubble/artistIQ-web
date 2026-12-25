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
import { releasable, reviewDrawing } from "./review";
import type { DrawingReview } from "./types";

const MAX_ATTEMPTS = 3;
const score = (r: DrawingReview) =>
  Math.min(r.styleMatch, r.promptMatch) - 0.15 * r.anomalies.length - 0.3 * r.violations.length - 0.02 * (r.notes?.length ?? 0);
const fixesFor = (r: DrawingReview) =>
  [r.fixes, ...r.anomalies.map((a) => "Defect: " + a), ...r.violations.map((v) => "Violation: " + v), ...(r.notes ?? []).map((n) => "Improve: " + n)].filter(Boolean).join("\n");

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
    let best: { raw: Buffer; review: DrawingReview } | null = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      await db.update(drawings).set({ status: "generating", attempts: attempt }).where(eq(drawings.id, id));
      let candidate: Buffer;
      try {
        // After the first attempt, revise the best draft so far rather than starting over.
        candidate = await renderInStyle({ strand: ver.strand, interpretation, aspectRatio: d.aspectRatio, references, base: best?.raw, feedback: best ? fixesFor(best.review) : undefined });
      } catch (e) {
        // An empty render costs this attempt only; earlier candidates and later attempts still count.
        if (!(e instanceof RenderError)) throw e;
        console.warn("runDrawing: attempt produced no image", attempt, e.problems);
        continue;
      }
      await db.update(drawings).set({ status: "reviewing" }).where(eq(drawings.id, id));
      const review = { ...(await reviewDrawing({ strand: ver.strand, interpretation, image: candidate, references, aspectRatio: d.aspectRatio })), attempt };
      metric("draw.review", 1, { outcome: review.pass ? "pass" : "reject", attempt: String(attempt) });
      if (!best || (releasable(review) && !releasable(best.review)) || (releasable(review) === releasable(best.review) && score(review) > score(best.review))) best = { raw: candidate, review };
      if (review.pass) break;
    }
    // A weaker style score only triggers revisions; the best clean candidate is always released.
    if (!best || !releasable(best.review)) {
      await db.update(drawings).set({
        status: "failed", review: best?.review ?? null,
        error: best
          ? `Every attempt had a visible defect or broke one of ${dna.artistName}'s rules, so nothing was released.`
          : "The image service did not return a picture after several tries. Please try again.",
      }).where(eq(drawings.id, id));
      metric("draw.outcome", 1, { outcome: "rejected_by_review" });
      return;
    }
    const raw = best.raw;
    const out = await applyProvenance(raw, {
      dnaName: dna.name, artist: dna.artistName, address: dna.address?.startsWith("dna1") ? dna.address : ver.strand.address, code: d.code, site, fingerprint: ver.fingerprint,
    });
    const pathname = `drawings/${d.userId}/${d.id}.png`;
    await putPrivate(pathname, out.full, "image/png");
    await db.update(drawings).set({
      status: "ready", review: best.review, pathname, width: out.width, height: out.height, hashArt: out.hashArt, hashFull: out.hashFull,
    }).where(eq(drawings.id, id));
    metric("draw.outcome", 1, { outcome: "ok" });
    metric("draw.latency_ms", Date.now() - t0);
  } catch (e) {
    console.error("runDrawing failed", e);
    metric("draw.outcome", 1, { outcome: "error" });
    await db.update(drawings).set({ status: "failed", error: "Something interrupted this drawing. Please try again." }).where(eq(drawings.id, id));
  }
}
