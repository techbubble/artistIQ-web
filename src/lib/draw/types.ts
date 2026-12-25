import { z } from "zod";

export const gateSchema = z.object({
  verdict: z.enum(["draw", "refuse"]),
  reason: z.string().describe("One or two sentences addressed to the requester, explaining the decision respectfully"),
  interpretation: z.string().describe("If drawing: how THIS artist would approach the request, as a concrete scene description in their idiom. Empty if refused."),
  conflicts: z.array(z.string()).describe("Specific boundaries or traits the request conflicts with"),
  confidence: z.number().min(0).max(1),
});
export type GateVerdict = z.infer<typeof gateSchema>;

export const reviewSchema = z.object({
  styleMatch: z.number().min(0).max(1).describe("How faithfully the image follows the DNA: medium, mark-making, palette, line, composition, signature traits. 1 = indistinguishable from the artist's hand"),
  promptMatch: z.number().min(0).max(1).describe("How well the image depicts the requested subject as interpreted"),
  cogent: z.boolean().describe("The image reads as one coherent, finished artwork"),
  anomalies: z.array(z.string()).describe("Blocking defects only: obvious at thumbnail size and making the image unusable. Malformed faces, hands or limbs; extra or fused body parts; impossible structures that dominate the image; large legible text or a watermark; collage seams; a near-copy of an existing artwork. Small marks, corner scribbles, faint pseudo-signatures and local imperfections are NOT blocking: put them in notes. When in doubt, use notes. Empty if none"),
  notes: z.array(z.string()).describe("Everything else worth improving: minor imperfections, small marks or pseudo-signatures, soft stylistic deviations (including anything on the 'avoid' list). They lower styleMatch but never block release. Empty if none"),
  violations: z.array(z.string()).describe("Only breaches of the DNA's 'never' list or the artist's directives. 'Avoid' items are NOT violations"),
  pass: z.boolean(),
  fixes: z.string().describe("If not passing: specific instructions for the next attempt. Empty if passing"),
});
export type DrawingReview = z.infer<typeof reviewSchema> & { attempt: number };

export const ASPECTS = ["1:1", "4:5", "3:4", "2:3", "5:4", "4:3", "3:2", "16:9", "9:16"] as const;
export type Aspect = (typeof ASPECTS)[number];
