import "server-only";
import { generateText } from "ai";
import { MODELS } from "@/lib/ai/models";
import type { Strand } from "@/lib/dna/types";

export async function renderInStyle(opts: { strand: Strand; interpretation: string; aspectRatio: string; references: Buffer[]; feedback?: string }) {
  const p = opts.strand.phenotype;
  const text = `Create ONE new, original artwork.
The attached images are the artist's own works, provided ONLY as style references. Do not reproduce their compositions, figures or exact subjects; compose something new.

STYLE (follow exactly):
${p.stylePrompt}

Signature traits to preserve: ${p.signatureTraits.join("; ")}
Medium: ${p.medium}. Line: ${p.lineQuality}. Marks: ${p.markMaking}.
Palette (hex): ${opts.strand.genome.palette.map((c) => c.hex).join(", ")}
Avoid: ${[...p.boundaries.avoid, ...opts.strand.directives.map((d) => d.text)].join("; ")}
No text, letters, signatures, frames, borders or watermarks in the image.

SUBJECT:
${opts.interpretation}${opts.feedback ? `

A PREVIOUS ATTEMPT WAS REJECTED. Fix this:
${opts.feedback}` : ""}`;

  const result = await generateText({
    model: MODELS.image,
    providerOptions: {
      google: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: opts.aspectRatio } },
    },
    messages: [{
      role: "user",
      content: [
        ...opts.references.map((b) => ({ type: "file" as const, data: b, mediaType: "image/jpeg" })),
        { type: "text" as const, text },
      ],
    }],
  });
  const img = result.files.find((f) => f.mediaType.startsWith("image/"));
  if (!img) throw new Error("The image model returned no image" + (result.text ? ": " + result.text.slice(0, 200) : ""));
  return Buffer.from(img.uint8Array);
}
