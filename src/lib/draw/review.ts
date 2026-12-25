import "server-only";
import { generateText, Output } from "ai";
import { MODELS } from "@/lib/ai/models";
import { forModel } from "@/lib/dna/analyze";
import type { Strand } from "@/lib/dna/types";
import { reviewSchema } from "./types";

export const PASS = { style: 0.7, prompt: 0.6 };

/** A strict second look at a rendered image before anyone sees it. */
export async function reviewDrawing(opts: { strand: Strand; interpretation: string; image: Buffer; references: Buffer[] }) {
  const p = opts.strand.phenotype;
  const { output } = await generateText({
    model: MODELS.review,
    output: Output.object({ schema: reviewSchema }),
    system: `You are a demanding art director protecting ${opts.strand.artist}'s style. An artist's style is sacred: an off-style or defective image published under their name is a harm.
The FIRST image is a new candidate. The following images are the artist's real works, for comparison only.
Judge strictly:
- styleMatch: would a knowledgeable viewer believe the artist made it? Penalize generic "AI art" polish, wrong medium, wrong palette, wrong line quality, or blended styles.
- promptMatch: does it depict the requested subject, as interpreted for this artist?
- anomalies: list every concrete defect you can see.
- violations: anything breaking the boundaries below.
pass = styleMatch >= ${PASS.style} AND promptMatch >= ${PASS.prompt} AND cogent AND no significant anomalies AND no violations.`,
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
  const pass = output.pass && output.styleMatch >= PASS.style && output.promptMatch >= PASS.prompt && output.cogent && output.violations.length === 0;
  return { ...output, pass };
}
