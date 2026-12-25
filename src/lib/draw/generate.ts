import "server-only";
import { generateText } from "ai";
import { metric } from "@vercel/functions";
import { MODELS } from "@/lib/ai/models";
import { forModel } from "@/lib/dna/analyze";
import type { Strand } from "@/lib/dna/types";

/** base: the best draft so far; when given, the model revises it instead of starting over. */
type RenderOpts = { strand: Strand; interpretation: string; aspectRatio: string; references: Buffer[]; feedback?: string; base?: Buffer };

function buildPrompt(opts: RenderOpts) {
  const p = opts.strand.phenotype;
  const intro = opts.base
    ? `The FIRST attached image is a draft of a new artwork. Revise it into the finished work: keep its subject and overall composition, and fix every problem listed under FIX. The other attached images are the artist's own works, provided ONLY as style references.`
    : `Create ONE new, original artwork.
The attached images are the artist's own works, provided ONLY as style references. Do not reproduce their compositions, figures or exact subjects; compose something new.`;
  return `${intro}

STYLE (follow exactly):
${p.stylePrompt}

Signature traits to preserve: ${p.signatureTraits.join("; ")}
Medium: ${p.medium}. Line: ${p.lineQuality}. Marks: ${p.markMaking}.
Palette (hex): ${opts.strand.genome.palette.map((c) => c.hex).join(", ")}
Avoid: ${[...p.boundaries.avoid, ...opts.strand.directives.map((d) => d.text)].join("; ")}
No text, letters, signatures, frames, borders or watermarks in the image.

SUBJECT:
${opts.interpretation}${opts.feedback ? `

FIX:
${opts.feedback}` : ""}`;

}

/**
 * Image models occasionally return no image (transient errors, over-cautious filters on the
 * references or on review feedback). Walk a fallback chain before giving up so one empty
 * response never sinks a drawing.
 */
const CHAIN: { model: string; refs: boolean; feedback: boolean; base: boolean }[] = [
  { model: MODELS.image, refs: true, feedback: true, base: true },
  { model: MODELS.image, refs: true, feedback: true, base: true },
  { model: MODELS.image, refs: true, feedback: false, base: false },
  { model: MODELS.image, refs: false, feedback: false, base: false },
];

export async function renderInStyle(opts: RenderOpts) {
  const problems: string[] = [];
  for (const [i, step] of CHAIN.entries()) {
    try {
      const base = step.base ? opts.base : undefined;
      const text = buildPrompt({ ...opts, base, feedback: step.feedback || base ? opts.feedback : undefined });
      const result = await generateText({
        model: step.model,
        maxRetries: 2,
        providerOptions: { google: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: opts.aspectRatio } } },
        messages: [{
          role: "user",
          content: [
            ...(base ? [{ type: "file" as const, data: await forModel(base, 1024), mediaType: "image/jpeg" }] : []),
            ...(step.refs ? opts.references.map((b) => ({ type: "file" as const, data: b, mediaType: "image/jpeg" })) : []),
            { type: "text" as const, text },
          ],
        }],
      });
      const img = result.files.find((f) => f.mediaType.startsWith("image/"));
      if (img) {
        if (i > 0) metric("draw.render_fallback", 1, { step: String(i) });
        return Buffer.from(img.uint8Array);
      }
      problems.push(`${step.model}: no image (${result.finishReason}${result.text ? ", " + result.text.slice(0, 120) : ""})`);
    } catch (e) {
      problems.push(`${step.model}: ${e instanceof Error ? e.message.slice(0, 160) : "error"}`);
    }
    console.warn("renderInStyle: empty render", problems.at(-1));
    metric("draw.render_empty", 1, { step: String(i) });
  }
  throw new RenderError(problems);
}

export class RenderError extends Error {
  constructor(readonly problems: string[]) {
    super("The image service did not return a picture after several tries.");
  }
}
