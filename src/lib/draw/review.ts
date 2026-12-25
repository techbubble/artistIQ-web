import "server-only";
import { generateText, Output } from "ai";
import { MODELS } from "@/lib/ai/models";
import { forModel } from "@/lib/dna/analyze";
import type { Strand } from "@/lib/dna/types";
import { reviewSchema } from "./types";

export const PASS = { style: 0.7, prompt: 0.6 };

/** A strict second look at a rendered image before anyone sees it. */
export async function reviewDrawing(opts: { strand: Strand; interpretation: string; image: Buffer; references: Buffer[]; aspectRatio: string }) {
  const p = opts.strand.phenotype;
  const { output } = await generateText({
    model: MODELS.review,
    output: Output.object({ schema: reviewSchema }),
    system: `You are a demanding art director protecting ${opts.strand.artist}'s style. An artist's style is sacred: an off-style or defective image published under their name is a harm. Write in American English (color, center, gray, harbor, traveler).
The FIRST image is a new candidate. The following images are the artist's real works, for comparison only.
Judge strictly:
- styleMatch: would a knowledgeable viewer believe the artist made it? Penalize generic "AI art" polish, wrong medium, wrong palette, wrong line quality, or blended styles.
- promptMatch: does it depict the requested subject, as interpreted for this artist?
- anomalies: only serious defects (see schema). Small imperfections go in notes.
- notes: minor imperfections and soft deviations, including anything on the Avoid list. Reflect them in styleMatch; they never block on their own.
- violations: only breaches of the Never list or the artist's directives.
The requester chose the format and aspect ratio (${opts.aspectRatio}); never penalize it.
Real artists are not perfect: judge as a curator deciding whether this could hang in a show of the artist's work, not as a pixel inspector.
pass = styleMatch >= ${PASS.style} AND promptMatch >= ${PASS.prompt} AND cogent AND no anomalies AND no violations.`,
    messages: [{
      role: "user",
      content: [
        { type: "file", data: await forModel(opts.image, 1024), mediaType: "image/jpeg" },
        ...opts.references.slice(0, 3).map((b) => ({ type: "file" as const, data: b, mediaType: "image/jpeg" })),
        {
          type: "text",
          text: `DNA summary: ${p.summary}
Signature traits: ${p.signatureTraits.join("; ")}
Medium: ${p.medium}. Line: ${p.lineQuality}. Marks: ${p.markMaking}.
Palette: ${opts.strand.genome.palette.map((c) => c.hex).join(", ")}
Never: ${p.boundaries.never.join("; ")}
Avoid: ${p.boundaries.avoid.join("; ")}
Directives: ${opts.strand.directives.map((d) => d.text).join("; ") || "(none)"}

Requested subject, as interpreted for this artist: ${opts.interpretation}`,
        },
      ],
    }],
  });
  // Enforce thresholds even if the model is lenient.
  // Pass is recomputed from the parts so a soft "avoid" never blocks and a hard defect always does.
  const pass = output.styleMatch >= PASS.style && output.promptMatch >= PASS.prompt && output.cogent && output.violations.length === 0 && output.anomalies.length === 0;
  return { ...output, pass };
}
