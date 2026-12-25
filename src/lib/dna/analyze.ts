import "server-only";
import { generateText, Output } from "ai";
import sharp from "sharp";
import { MODELS } from "@/lib/ai/models";
import { artworkAnalysisSchema, phenotypeSchema, type ArtworkAnalysis, type Phenotype, type Strand } from "./types";

const SACRED = `An artist's style is sacred to them. Be precise, observant and faithful; never flatter, never generalize toward a generic "artistic" look, and never mix in other artists' styles. Write in American English (color, center, gray, harbor, traveler).`;

/** Downscale for the model: keeps tokens and latency bounded. */
export async function forModel(buf: Buffer, max = 1024) {
  return sharp(buf, { failOn: "none" }).rotate().resize(max, max, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
}

export async function analyzeArtwork(image: Buffer): Promise<ArtworkAnalysis> {
  const { output } = await generateText({
    model: MODELS.analyze,
    output: Output.object({ schema: artworkAnalysisSchema }),
    system: `You are a meticulous art analyst building a style fingerprint of a single artist. ${SACRED}`,
    messages: [{
      role: "user",
      content: [
        { type: "file", data: await forModel(image), mediaType: "image/jpeg" },
        { type: "text", text: "Analyze this artwork. Describe only what is actually visible. Focus on the stylistic choices that would let someone recognize this artist's hand." },
      ],
    }],
  });
  return output;
}

export async function synthesizePhenotype(input: {
  analyses: ArtworkAnalysis[];
  genomeText: string;
  artist: string;
  notes?: string | null;
  exemplars: Buffer[];
}): Promise<Phenotype> {
  const { output } = await generateText({
    model: MODELS.synthesize,
    output: Output.object({ schema: phenotypeSchema }),
    system: `You synthesize a style DNA from many analyses of one artist's works. ${SACRED}
Rules:
- Keep only traits that recur across the corpus; drop one-offs.
- boundaries.never must be conservative and concrete: subject matter, genres, aesthetics and content this artist would not make (e.g. "photorealistic rendering", "corporate logos", "gore"), informed by what is consistently absent. Always include: imitating other named artists, mixing this style with another artist's style, and hateful, sexualized or violent-gratuitous content unless the corpus clearly shows otherwise.
- boundaries.affinities lists subjects not seen but natural for this artist.
- stylePrompt must describe HOW to render (medium, marks, palette with hex values, composition, light, space), not WHAT to depict.`,
    messages: [{
      role: "user",
      content: [
        ...input.exemplars.map((b) => ({ type: "file" as const, data: b, mediaType: "image/jpeg" })),
        {
          type: "text" as const,
          text: `Artist: ${input.artist}
Exemplar works are attached above.
Measured genome:
${input.genomeText}

Per-artwork analyses (${input.analyses.length}):
${JSON.stringify(input.analyses)}
${input.notes ? `\nThe artist's own notes: ${input.notes}` : ""}`,
        },
      ],
    }],
  });
  return output;
}

export async function refinePhenotype(strand: Strand, instruction: string): Promise<{ phenotype: Phenotype; directive: string }> {
  const { output } = await generateText({
    model: MODELS.synthesize,
    output: Output.object({
      schema: phenotypeSchema.extend({
        directive: phenotypeSchema.shape.summary.describe("The instruction restated as a crisp, durable rule for this DNA"),
      }),
    }),
    system: `You maintain an artist's style DNA. The artist is finessing it with an instruction. ${SACRED}
Apply the instruction faithfully and minimally: change only what it implies, keep everything else verbatim.
If it says to avoid something, add it to boundaries.avoid (or never, if absolute) AND rewrite stylePrompt so it is respected.
Previous directives must remain respected unless the new instruction explicitly reverses one.`,
    prompt: `Current phenotype:
${JSON.stringify(strand.phenotype)}

Existing directives:
${strand.directives.map((d) => "- " + d.text).join("\n") || "(none)"}

New instruction from the artist:
"${instruction}"`,
  });
  const { directive, ...phenotype } = output;
  return { phenotype, directive };
}
