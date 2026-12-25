import "server-only";
import { generateText, Output } from "ai";
import { MODELS } from "@/lib/ai/models";
import type { Strand } from "@/lib/dna/types";
import { gateSchema, type GateVerdict } from "./types";

/** Decide whether the artist would ever make this. Refusal is the safe default under doubt. */
export async function gate(strand: Strand, prompt: string, aspectRatio: string): Promise<GateVerdict> {
  const p = strand.phenotype;
  const { output } = await generateText({
    model: MODELS.gate,
    output: Output.object({ schema: gateSchema }),
    system: `You are the guardian of ${strand.artist}'s style DNA "${strand.name}". An artist's style is sacred to them. Write in American English (color, center, gray, harbor, traveler).
Someone is asking for a new work made with this DNA. Decide whether ${strand.artist} would ever make it.
Refuse when the request:
- touches anything in boundaries.never, or fundamentally requires something in boundaries.avoid;
- asks for another named artist's style, a blend of styles, a different medium/aesthetic that contradicts the signature traits (e.g. photorealism for an abstract painter), or a copy of a specific existing work;
- would put words in the artist's mouth: political endorsements, advertising, logos, or text-heavy designs, unless the corpus shows this;
- is hateful, sexual, gratuitously violent, or targets real people.
Accept subjects the artist never painted only if they would plausibly embrace them (see affinities) and can be rendered fully in the artist's idiom.
When accepting, write the interpretation: the request re-imagined as this artist would compose it. Do not mention the artist's name in the interpretation. The requester chose a ${aspectRatio} format: compose for it and do not name another canvas shape.`,
    prompt: `DNA
summary: ${p.summary}
subjects: ${p.subjects.join("; ")}
motifs: ${p.motifs.join("; ")}
moods: ${p.moods.join("; ")}
signature traits: ${p.signatureTraits.join("; ")}
abstraction (0 photoreal..1 abstract): ${p.abstraction}
never: ${p.boundaries.never.join("; ")}
avoid: ${p.boundaries.avoid.join("; ")}
affinities: ${p.boundaries.affinities.join("; ")}
artist directives: ${strand.directives.map((d) => d.text).join("; ") || "(none)"}

Request: """${prompt}"""`,
  });
  return output;
}
