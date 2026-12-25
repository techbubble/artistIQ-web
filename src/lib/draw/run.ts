import "server-only";
import { eq } from "drizzle-orm";
import { metric } from "@vercel/functions";
import { db, drawings, dnas, dnaVersions, artworks } from "@/db";
import { loadArtworkBytes, putPrivate } from "@/lib/storage";
import { forModel } from "@/lib/dna/analyze";
import { inArray } from "drizzle-orm";
import { gate } from "./gate";
import { renderInStyle } from "./generate";
import { applyProvenance } from "./watermark";
import { reviewDrawing } from "./review";
import type { DrawingReview } from "./types";

const MAX_ATTEMPTS = 3;
const score = (r: { styleMatch: number; promptMatch: number; anomalies: string[]; violations: string[] }) =>
  Math.min(r.styleMatch, r.promptMatch) - 0.1 * r.anomalies.length - 0.3 * r.violations.length;

export async function runDrawing(id: string, site: string) {
  const t0 = Date.now();
  const [d] = await db.select().from(drawings).where(eq(drawings.id, id));
  if (!d) return;
  try {
    const [[dna], [ver]] = await Promise.all([
      db.select().from(dnas).where(eq(dnas.id, d.dnaId)),
      db.select().from(dnaVersions).where(eq(dnaVersions.id, d.dnaVersionId)),
    ]);
    const verdict = await gate(ver.strand, d.prompt);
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
    let feedback: string | undefined;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      await db.update(drawings).set({ status: "generating", attempts: attempt }).where(eq(drawings.id, id));
      const candidate = await renderInStyle({ strand: ver.strand, interpretation, aspectRatio: d.aspectRatio, references, feedback });
      await db.update(drawings).set({ status: "reviewing" }).where(eq(drawings.id, id));
      const review = { ...(await reviewDrawing({ strand: ver.strand, interpretation, image: candidate, references })), attempt };
      metric("draw.review", 1, { outcome: review.pass ? "pass" : "reject", attempt: String(attempt) });
      if (!best || (review.pass && !best.review.pass) || score(review) > score(best.review)) best = { raw: candidate, review };
      if (review.pass) break;
      feedback = [review.fixes, ...review.anomalies.map((a) => "Defect: " + a), ...review.violations.map((v) => "Violation: " + v)].filter(Boolean).join("\n");
    }
    if (!best || !best.review.pass) {
      await db.update(drawings).set({
        status: "failed", review: best?.review ?? null,
        error: `No attempt met the bar for ${dna.artistName}'s style after ${MAX_ATTEMPTS} tries, so nothing was released.`,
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
    await db.update(drawings).set({ status: "failed", error: e instanceof Error ? e.message.slice(0, 300) : "failed" }).where(eq(drawings.id, id));
  }
}
